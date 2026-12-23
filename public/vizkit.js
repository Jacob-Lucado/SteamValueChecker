// Shared drawing kit for the music overlays: color palettes, the cover-color picker and every visualizer shape.
// The now-playing card, the full-screen visualizer and the pet all draw with this, so a shape looks the same everywhere.
(function (root) {
  "use strict";
  // [accent, accent2, card background, text, muted]
  const PALETTES = {
    midnight: ["#4da3ff", "#7c6cff", "#0f1724", "#f4f8fd", "#a9bad2"], daylight: ["#2563eb", "#9333ea", "#ffffff", "#0a1424", "#4a5d78"],
    mono: ["#e5e7eb", "#9ca3af", "#111111", "#ffffff", "#a3a3a3"], sunset: ["#ff7a59", "#ff3d81", "#24121c", "#fff3ee", "#e8b6a8"],
    spring: ["#7bd88f", "#f6a6c1", "#13201a", "#f2fff4", "#b5d8c0"], summer: ["#ffd23f", "#2ec4b6", "#0c2230", "#fffbea", "#b3d6dc"],
    autumn: ["#e8833a", "#b5482b", "#1f140d", "#fff1e3", "#d6b394"], winter: ["#a8dcff", "#e6f4ff", "#0d1a2a", "#f5fbff", "#a9c3da"],
    christmas: ["#e63946", "#2a9d5c", "#12100f", "#fff8f0", "#d9c7b8"], halloween: ["#ff8c1a", "#8f3cff", "#120b16", "#fff4e6", "#c9b2d6"],
    synthwave: ["#ff2fd1", "#22d3ee", "#160a2b", "#fdf2ff", "#c4a8e6"], ocean: ["#1fb5c7", "#3b82f6", "#061a26", "#e9fbff", "#9fc7d4"],
    forest: ["#4ade80", "#a3e635", "#0b1a10", "#ecfdf0", "#a7c9b0"], candy: ["#ff8ad8", "#8ae3ff", "#2a1630", "#fff0fb", "#e3b8d8"],
    steam: ["#66c0f4", "#1999ff", "#171a21", "#e6edf6", "#8f98a0"], gold: ["#f5c542", "#e08e0b", "#17130a", "#fffaf0", "#d8c59b"]
  };
  const SHAPES = ["bars", "mirror", "peaks", "blocks", "wave", "area", "dots", "ribbon", "spikes", "meter", "blast", "circle", "glow", "towers", "flames", "galaxy", "strings", "rings"];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hexToRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgbToHex = (r, g, b) => "#" + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
  const alpha = (h, a) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; };

  // Where a song plays, as a little box with that place's color. Hidden when it isn't known or "src=0" is in the address.
  const FROM = { Spotify: "#1ed760", YouTube: "#ff3b3b", "YouTube Music": "#ff3b3b", SoundCloud: "#ff6a1a", "Apple Music": "#fa4f6b", TIDAL: "#e6e6e6", Deezer: "#a855f7", "Amazon Music": "#33c9dc", Qobuz: "#6aa9ff", VLC: "#ff9a2e" };
  function fromBox() {
    const box = document.createElement("span"), dot = document.createElement("i"), name = document.createElement("span"); box.className = "from"; box.append(dot, name); box.hidden = true;
    Object.assign(box.style, { display: "none", alignItems: "center", gap: ".45em", padding: ".28em .7em .3em .6em", borderRadius: ".6em", background: "rgba(10,14,22,.92)", border: "1px solid rgba(255,255,255,.18)", color: "#fff", font: "700 13px/1.2 Inter, 'Segoe UI', system-ui, sans-serif", letterSpacing: "0", textTransform: "none", whiteSpace: "nowrap", textShadow: "none", boxShadow: "0 4px 14px rgba(0,0,0,.35)", opacity: "1", width: "max-content" });
    Object.assign(dot.style, { width: ".62em", height: ".62em", borderRadius: "50%", flex: "none", display: "block" }); Object.assign(name.style, { all: "unset" });
    const off = new URLSearchParams(location.search).get("src") === "0";
    box.set = from => { const on = !off && Boolean(from); box.hidden = !on; box.style.display = on ? "inline-flex" : "none"; name.textContent = from || ""; dot.style.background = FROM[from] || "#9fb3c8"; return on; };
    return box;
  }

  // the same color, moved round the color wheel
  function turn([r, g, b], deg) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn || 1, s = mx ? Math.max(0.45, (mx - mn) / mx) : 0.6;
    const hue = ((mx === r ? (g - b) / d : mx === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + deg + 720) % 360;
    return [5, 3, 1].map(n => { const k = (n + hue / 60) % 6; return mx * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))); });
  }
  // Two strong colors from a cover, for the "Match the cover" palette. Quietly gives up if the image won't share its pixels.
  function coverColors(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image(); img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer";
      img.onload = () => {
        try {
          const c = document.createElement("canvas"); c.width = c.height = 32;
          const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 32, 32);
          const d = x.getImageData(0, 0, 32, 32).data, buckets = new Map();
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
            if (mx < 40 || sat < 0.25) continue; // skip near-black and greys, they make dull accents
            const key = (r >> 5) << 6 | (g >> 5) << 3 | (b >> 5), e = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0, s: 0 };
            e.n++; e.r += r; e.g += g; e.b += b; e.s += sat; buckets.set(key, e);
          }
          const list = [...buckets.values()].map(e => ({ score: e.n * (0.5 + e.s / e.n), c: [e.r / e.n, e.g / e.n, e.b / e.n] })).sort((a, b) => b.score - a.score);
          if (!list.length) return resolve(null);
          const lift = c => { const m = Math.max(...c); const k = m < 170 ? 170 / Math.max(m, 1) : 1; return c.map(v => v * k); };
          const a = lift(list[0].c), far = list.find(e => Math.hypot(e.c[0] - list[0].c[0], e.c[1] - list[0].c[1], e.c[2] - list[0].c[2]) > 90);
          const b = far ? lift(far.c) : turn(a, 55); // a one-color cover gets a neighbor a little further round the wheel
          resolve([rgbToHex(...a), rgbToHex(...b)]);
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // ----- visualizer shapes. v is a Float32Array of 0..1 levels, low notes first. -----
  const sampleAt = (v, x) => { const p = x * (v.length - 1), i = Math.floor(p), f = p - i; return v[i] + ((v[Math.min(v.length - 1, i + 1)] ?? v[i]) - v[i]) * f; };
  const fold = x => { x = Math.abs(x) % 2; return x > 1 ? 2 - x : x; }; // runs 0 to 1 and back, so a shape that wraps has no cliff in it
  const fits = (most, w, dpr) => clamp(Math.floor(w / (5 * dpr)), 6, most); // fewer bars on a narrow canvas, so they stay bars
  const energy = (v, from = 0, to = 4) => { let s = 0; for (let i = from; i < to; i++) s += v[i]; return s / (to - from); };
  function grad(ctx, h, a, b, top = 0.2) { const g = ctx.createLinearGradient(0, h * top, 0, h); g.addColorStop(0, alpha(b, 0.15)); g.addColorStop(1, alpha(a, 0.85)); return g; }
  const peaks = new WeakMap();

  function draw(ctx, shape, v, w, h, o) {
    const a = o.accent, b = o.accent2, dpr = o.dpr || 1, t = o.t || 0;
    ctx.save();
    switch (shape) {
      case "mirror": {
        const N = fits(48, w, dpr), gap = w / N, bw = gap * 0.55; ctx.fillStyle = grad(ctx, h, a, b, 0);
        for (let i = 0; i < N; i++) { const val = sampleAt(v, Math.abs(i - N / 2) / (N / 2)) ** 1.2, bh = Math.max(2 * dpr, val * h * 0.42); ctx.fillRect(i * gap + (gap - bw) / 2, h / 2 - bh, bw, bh * 2); }
        break;
      }
      case "peaks": {
        const N = fits(32, w, dpr), gap = w / N, bw = gap * 0.62; let pk = peaks.get(ctx); if (!pk || pk.length !== N) { pk = new Float32Array(N); peaks.set(ctx, pk); }
        ctx.fillStyle = grad(ctx, h, a, b);
        for (let i = 0; i < N; i++) {
          const val = sampleAt(v, i / (N - 1)) ** 1.25; pk[i] = Math.max(val, pk[i] - 0.012);
          const bh = Math.max(2 * dpr, val * h * 0.8); ctx.fillRect(i * gap + (gap - bw) / 2, h - bh, bw, bh);
          ctx.fillStyle = a; ctx.fillRect(i * gap + (gap - bw) / 2, h - pk[i] * h * 0.8 - 4 * dpr, bw, 3 * dpr); ctx.fillStyle = grad(ctx, h, a, b);
        }
        break;
      }
      case "blocks": {
        const N = fits(24, w, dpr), rows = 12, gap = w / N, bw = gap * 0.7, rh = (h * 0.85) / rows;
        for (let i = 0; i < N; i++) {
          const lit = Math.round(sampleAt(v, i / (N - 1)) ** 1.1 * rows);
          for (let r = 0; r < lit; r++) { ctx.fillStyle = r > rows * 0.75 ? b : alpha(a, 0.45 + 0.55 * (r / rows)); ctx.fillRect(i * gap + (gap - bw) / 2, h - (r + 1) * rh, bw, rh * 0.72); }
        }
        break;
      }
      case "wave": case "ribbon": {
        const lines = shape === "ribbon" ? 3 : 1;
        for (let L = 0; L < lines; L++) {
          ctx.beginPath(); ctx.lineWidth = (shape === "ribbon" ? 2 : 3) * dpr; ctx.strokeStyle = L === 1 ? b : alpha(a, L === 2 ? 0.5 : 1);
          for (let x = 0; x <= w; x += 4 * dpr) {
            const k = x / w, amp = sampleAt(v, k) * h * 0.38, y = h / 2 + Math.sin(k * Math.PI * (4 + L * 2) + t * (2 + L)) * amp * (1 - Math.abs(k - 0.5));
            x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.shadowColor = a; ctx.shadowBlur = 10 * dpr; ctx.stroke();
        }
        break;
      }
      case "area": {
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 6 * dpr) ctx.lineTo(x, h - sampleAt(v, x / w) ** 1.2 * h * 0.8);
        ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = grad(ctx, h, a, b, 0.1); ctx.fill();
        ctx.strokeStyle = a; ctx.lineWidth = 2 * dpr; ctx.stroke();
        break;
      }
      case "dots": {
        const N = 28, gap = w / N, rows = 8, rh = (h * 0.85) / rows;
        for (let i = 0; i < N; i++) {
          const lit = sampleAt(v, i / (N - 1)) * rows;
          for (let r = 0; r < rows; r++) { const on = r < lit; ctx.fillStyle = on ? (r > rows * 0.7 ? b : a) : alpha(a, 0.08); ctx.beginPath(); ctx.arc(i * gap + gap / 2, h - (r + 0.5) * rh, Math.min(gap, rh) * 0.32, 0, 7); ctx.fill(); }
        }
        break;
      }
      case "spikes": {
        const N = 64; ctx.fillStyle = grad(ctx, h, a, b, 0);
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let i = 0; i <= N; i++) { const x = (i / N) * w, val = sampleAt(v, Math.abs(i / N - 0.5) * 2); ctx.lineTo(x, h - (i % 2 ? val ** 1.1 * h * 0.95 : val * h * 0.2)); }
        ctx.lineTo(w, h); ctx.fill();
        break;
      }
      case "meter": {
        const lvl = clamp(energy(v, 0, v.length) * 1.4, 0, 1), lo = clamp(energy(v, 0, 6) * 1.3, 0, 1);
        const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, a); g.addColorStop(0.75, b); g.addColorStop(1, "#ff4d4d");
        ctx.fillStyle = alpha(a, 0.1); ctx.fillRect(0, h * 0.25, w, h * 0.2); ctx.fillRect(0, h * 0.55, w, h * 0.2);
        ctx.fillStyle = g; ctx.fillRect(0, h * 0.25, w * lvl, h * 0.2); ctx.fillRect(0, h * 0.55, w * lo, h * 0.2);
        break;
      }
      case "blast": {
        const e = energy(v, 0, 5), r = Math.min(w, h) * (0.15 + e * 0.6), g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
        g.addColorStop(0, alpha(a, 0.85 * e)); g.addColorStop(0.35, alpha(b, 0.45 * e)); g.addColorStop(1, alpha(b, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = alpha(a, 0.9); ctx.lineWidth = 3 * dpr; ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, 7); ctx.stroke();
        break;
      }
      case "circle": {
        const cx = w / 2, cy = h / 2, base = Math.min(w, h) * 0.22, N = 72;
        ctx.strokeStyle = a; ctx.lineWidth = 2.5 * dpr; ctx.lineCap = "round";
        for (let i = 0; i < N; i++) { const ang = (i / N) * Math.PI * 2 + t * 0.2, val = sampleAt(v, Math.abs(i / N - 0.5) * 2), len = base * 0.15 + val * base * 1.1;
          ctx.strokeStyle = i % 2 ? a : b; ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * base, cy + Math.sin(ang) * base); ctx.lineTo(cx + Math.cos(ang) * (base + len), cy + Math.sin(ang) * (base + len)); ctx.stroke(); }
        break;
      }
      case "glow": {
        ctx.beginPath(); ctx.lineWidth = 4 * dpr; ctx.strokeStyle = a; ctx.shadowColor = a; ctx.shadowBlur = 24 * dpr;
        for (let x = 0; x <= w; x += 5 * dpr) { const y = h * 0.6 - sampleAt(v, x / w) ** 1.3 * h * 0.5; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke(); ctx.shadowColor = b; ctx.strokeStyle = alpha(b, 0.6); ctx.lineWidth = 2 * dpr; ctx.stroke();
        break;
      }
      case "towers": { // little 3D blocks, seen from the corner
        const N = 18, gap = w / (N + 1), bw = gap * 0.62, dx = bw * 0.42, dy = bw * 0.26;
        for (let i = 0; i < N; i++) {
          const val = sampleAt(v, i / (N - 1)) ** 1.15, bh = Math.max(3 * dpr, val * h * 0.76), x = gap * 0.5 + i * gap, y = h - bh;
          const g = ctx.createLinearGradient(0, y, 0, h); g.addColorStop(0, a); g.addColorStop(1, alpha(b, 0.55)); ctx.fillStyle = g; ctx.fillRect(x, y, bw, bh);
          ctx.fillStyle = alpha(b, 0.75); ctx.beginPath(); ctx.moveTo(x + bw, y); ctx.lineTo(x + bw + dx, y - dy); ctx.lineTo(x + bw + dx, h); ctx.lineTo(x + bw, h); ctx.fill();
          ctx.fillStyle = alpha("#ffffff", 0.35 + val * 0.5); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y - dy); ctx.lineTo(x + bw + dx, y - dy); ctx.lineTo(x + bw, y); ctx.fill();
        }
        break;
      }
      case "flames": {
        ctx.globalCompositeOperation = "lighter";
        for (let L = 0; L < 4; L++) {
          const top = ctx.createLinearGradient(0, h * 0.1, 0, h); top.addColorStop(0, alpha(L % 2 ? b : a, 0)); top.addColorStop(1, alpha(L % 2 ? b : a, 0.42)); ctx.fillStyle = top;
          ctx.beginPath(); ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 6 * dpr) { const k = x / w, lick = Math.sin(k * (17 + L * 6) + t * (5 + L)) * 0.5 + Math.sin(k * (41 + L * 9) - t * (8 + L * 2)) * 0.3; ctx.lineTo(x, h - (sampleAt(v, fold(k + L * 0.11)) ** 1.1 * h * (0.8 - L * 0.1)) * (0.85 + lick * 0.35)); }
          ctx.lineTo(w, h); ctx.fill();
        }
        break;
      }
      case "galaxy": {
        const cx = w / 2, cy = h / 2, R = Math.min(w * 0.48, h * 0.95);
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 260; i++) {
          const k = i / 260, arm = (i % 3) * (Math.PI * 2 / 3), wob = Math.sin(i * 12.9898) * 43758.5453, j = wob - Math.floor(wob), val = sampleAt(v, k), ang = arm + k * 5.2 + t * (0.9 - k * 0.55) + (j - 0.5) * 0.7, d = R * k * (0.75 + val * 0.45);
          ctx.fillStyle = alpha(j > 0.5 ? a : b, 0.25 + val * 0.75); ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.45, (0.8 + j * 1.4 + val * 2.8) * dpr, 0, 7); ctx.fill();
        }
        const c = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 0.4); c.addColorStop(0, alpha("#ffffff", 0.35 + energy(v) * 0.6)); c.addColorStop(0.3, alpha(a, 0.35)); c.addColorStop(1, alpha(b, 0)); ctx.fillStyle = c; ctx.fillRect(0, 0, w, h);
        break;
      }
      case "strings": { // plucked guitar strings, low notes at the bottom
        const N = 7; ctx.lineCap = "round";
        for (let i = 0; i < N; i++) {
          const val = v[Math.round((i / (N - 1)) * (v.length - 1))], y0 = h * (0.9 - (i / (N - 1)) * 0.8), modes = 2 + i;
          ctx.strokeStyle = alpha(i % 2 ? a : b, 0.45 + val * 0.55); ctx.lineWidth = (3.4 - i * 0.35) * dpr; ctx.shadowColor = i % 2 ? a : b; ctx.shadowBlur = (4 + val * 18) * dpr; ctx.beginPath();
          for (let x = 0; x <= w; x += 5 * dpr) { const k = x / w, y = y0 + Math.sin(k * Math.PI) * Math.sin(k * Math.PI * modes) * Math.cos(t * (14 + i * 4)) * val * h * 0.13; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke();
        }
        break;
      }
      case "rings": {
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.48;
        for (let i = 0; i < 8; i++) {
          const val = v[i * 3], d = R * (0.16 + i * 0.12) * (1 + val * 0.12), from = t * (i % 2 ? -0.9 : 0.7) * (1 + i * 0.1) + i;
          ctx.strokeStyle = alpha(i % 2 ? b : a, 0.35 + val * 0.65); ctx.lineWidth = (2 + val * 6) * dpr; ctx.lineCap = "round"; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = val * 16 * dpr;
          for (let q = 0; q < 2; q++) { ctx.beginPath(); ctx.arc(cx, cy, d, from + q * Math.PI, from + q * Math.PI + 0.5 + val * 2.3); ctx.stroke(); }
        }
        break;
      }
      default: { // bars
        const N = fits(40, w, dpr), gap = w / N, bw = gap * 0.6; ctx.fillStyle = grad(ctx, h, a, b, 0.3);
        for (let i = 0; i < N; i++) { const bh = Math.max(2, sampleAt(v, i / (N - 1)) ** 1.3 * h * 0.75), r = Math.min(bw / 2, 8 * dpr); ctx.beginPath(); ctx.roundRect(i * gap + (gap - bw) / 2, h - bh, bw, bh + r, [r, r, 0, 0]); ctx.fill(); }
      }
    }
    ctx.restore();
  }

  // How strongly everything answers the music. "sens" in an overlay's address turns it down or up.
  const SENS = clamp(Number(new URLSearchParams(root.location?.search || "").get("sens")) || 1, 0.3, 2), ears = new WeakMap();
  const ease = (rate, n) => 1 - Math.pow(1 - rate, n);
  /**
   * Moves cur toward the newest levels: up fast, down slower. Quiet songs are lifted, a sound that just stays loud settles
   * a bit, and anything that jumps out goes further, so loud modern mixes still move. Works the same at any frame rate.
   * It listens for kicks too: beat(cur) is true on the one frame a kick lands.
   */
  function smooth(cur, aim, live, now = performance.now()) {
    let m = ears.get(cur); if (!m) ears.set(cur, m = { avg: new Float32Array(cur.length), at: now - 16, loud: 0.7, fast: 0, slow: 0, wild: 0.03, last: 0, ready: true, hit: false });
    const n = clamp((now - m.at) / 16.667, 0.05, 6); m.at = now;
    let top = 0; for (let i = 0; i < cur.length; i++) top = Math.max(top, aim[i]);
    if (live) m.loud += (top - m.loud) * ease(top > m.loud ? 0.12 : 0.005, n);
    const gain = live ? clamp(0.9 / Math.max(m.loud, 0.3), 1, 1.6) : 1;
    for (let i = 0; i < cur.length; i++) {
      const raw = live ? Math.min(1, aim[i] * gain) : 0; m.avg[i] += (raw - m.avg[i]) * ease(0.014, n);
      const jump = raw - m.avg[i], to = live ? clamp(raw - m.avg[i] * m.avg[i] * 0.25 * SENS + jump * (jump > 0 ? 0.9 : 0.45) * SENS, 0, 1) : 0;
      cur[i] += (to - cur[i]) * ease(to > cur[i] ? 0.72 : live ? 0.17 : 0.1, n);
    }
    const low = live ? Math.min(1, energy(aim, 0, 5) * gain) : 0;
    m.fast += (low - m.fast) * ease(0.5, n); m.slow += (low - m.slow) * ease(0.09, n);
    const d = m.fast - m.slow; m.wild += (Math.abs(d) - m.wild) * ease(0.008, n);
    if (d < m.wild * 0.4) m.ready = true;
    m.hit = live && m.ready && d > Math.max(0.05, m.wild * 1.25) / Math.sqrt(SENS) && now - m.last > 230;
    if (m.hit) { m.last = now; m.ready = false; }
  }
  const beat = cur => Boolean(ears.get(cur)?.hit);
  /** Hands the song's pulse to the stylesheet: --beat jumps to 1 on a kick and fades, --bass follows the low end. */
  function pulse(el, cur, now = performance.now()) {
    const p = el._pulse ||= { v: 0, to: 0, at: now, a: "", b: "" }, n = clamp((now - p.at) / 16.667, 0.05, 6); p.at = now;
    p.to = beat(cur) ? 1 : p.to * 0.9 ** n; p.v += (p.to - p.v) * ease(0.55, n);
    const a = (p.v < 0.02 ? 0 : p.v).toFixed(2), b = energy(cur, 0, 4).toFixed(2);
    if (a !== p.a) el.style.setProperty("--beat", p.a = a); if (b !== p.b) el.style.setProperty("--bass", p.b = b);
  }
  /** Ears for an overlay with no visualizer of its own: takes the same live feed and keeps the pulse going on el. */
  function listen(el, es, { local = false, port, delay = 200, playing = () => true, demo = false, onBeat = null } = {}) {
    const cur = new Float32Array(24), aim = new Float32Array(24); let q = [], last = -1, lastM = 0, fresh = 0, realAt = 0;
    const near = local ? localLevels(v => { for (let b = 0; b < 24; b++) aim[b] = v[b] / 255; fresh = realAt = performance.now(); q = []; }, port) : null;
    es?.addEventListener("viz", ev => {
      if (near?.fresh()) return;
      try {
        const m = JSON.parse(ev.data), bin = atob(m.d), at = realAt = performance.now(); if (m.m < lastM - 500 || m.f < last - 100) { q = []; last = m.f - 1; } lastM = m.m;
        for (let i = 0; i < Math.floor(bin.length / 24); i++) { const idx = m.f + i; if (idx <= last) continue; last = idx; q.push({ at: at + idx * 1024 / 48 - m.m + delay, v: Array.from({ length: 24 }, (_, b) => bin.charCodeAt(i * 24 + b) / 255) }); }
        if (q.length > 200) q.splice(0, q.length - 200);
      } catch { /* skip */ }
    });
    const tick = () => {
      requestAnimationFrame(tick); const now = performance.now();
      while (q.length && q[0].at <= now) { aim.set(q.shift().v); fresh = now; }
      if (demo && playing()) { fakeLevels(aim, now / 1000); fresh = now; }
      smooth(cur, aim, now - fresh < 700 && playing(), now); pulse(el, cur, now); if (onBeat && beat(cur)) onBeat();
    };
    requestAnimationFrame(tick);
  }
  // A believable bounce for previews and for older apps that don't send levels.
  function fakeLevels(aim, t, strength = 1) {
    const beat = Math.abs(Math.sin(t * 3.3)) ** 6;
    for (let b = 0; b < aim.length; b++) aim[b] = clamp(((0.32 + 0.22 * Math.sin(t * 4.2 + b * 0.6) + 0.12 * Math.sin(t * 9.1 + b * 1.7)) * (1 - b / (aim.length * 1.8)) + (b < 5 ? beat * 0.5 : 0)) * strength, 0, 1);
  }

  /**
   * Sound levels straight from the Streamify app on this PC (its local server, ws://127.0.0.1:<port>/ws/levels), so the
   * visualizer is in step with what you hear instead of a few hundred milliseconds behind it. Works whenever OBS runs on
   * the same PC as Streamify. Quietly retries if the app isn't open; the overlay keeps using the website feed until then.
   * onFrame gets a Uint8Array of 24 levels, 0-255.
   */
  function localLevels(onFrame, port) {
    port = Number(port) > 0 && Number(port) < 65536 ? Number(port) : 65530;
    let ws = null, wait = 2000, alive = 0;
    const open = () => {
      try { ws = new WebSocket(`ws://127.0.0.1:${port}/ws/levels`); } catch { setTimeout(open, wait); return; }
      ws.binaryType = "arraybuffer";
      ws.onopen = () => { wait = 2000; };
      ws.onmessage = e => {
        let v = null;
        if (typeof e.data === "string") { try { const b = atob(JSON.parse(e.data).l); v = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) v[i] = b.charCodeAt(i); } catch { return; } }
        else v = new Uint8Array(e.data);
        if (v.length >= 24) { alive = performance.now(); onFrame(v); }
      };
      ws.onclose = () => { ws = null; setTimeout(open, wait); wait = Math.min(15000, wait * 1.5); };
      ws.onerror = () => { try { ws.close(); } catch { /* closing */ } };
    };
    open();
    return { fresh: () => performance.now() - alive < 600 };
  }

  /**
   * The live feed, for overlays that have to run for hours in OBS. A browser quits for good if the site answers with an error
   * even once (like in the few seconds of an update), so this opens a new connection whenever that happens, or when nothing
   * has come in for a while.
   */
  function live(url) {
    const subs = []; let es = null, heard = 0, wait = 2000, timer = 0, done = false;
    const again = () => { if (done || timer) return; es?.close(); es = null; timer = setTimeout(() => { timer = 0; open(); }, wait * (0.8 + Math.random() * 0.4)); wait = Math.min(30000, wait * 1.6); };
    const hear = () => { heard = Date.now(); wait = 2000; };
    function open() {
      heard = Date.now();
      const e = es = new EventSource(url);
      e.onerror = () => { if (e === es && e.readyState === 2) again(); };
      for (const name of new Set(subs.map(x => x[0]))) e.addEventListener(name, hear);
      for (const [name, fn] of subs) e.addEventListener(name, fn);
    }
    open();
    const watch = setInterval(() => { if (es && Date.now() - heard > 45000) again(); }, 5000);
    const api = { addEventListener(name, fn) { subs.push([name, fn]); if (es) { es.addEventListener(name, hear); es.addEventListener(name, fn); } }, close() { done = true; clearInterval(watch); clearTimeout(timer); es?.close(); es = null; } };
    if (myId && !following && url.startsWith(myFeed)) follow(api);
    return api;
  }

  // A link that follows the studio ("fs" in the address) loads itself again when its look is changed there.
  const here = new URLSearchParams(root.location?.search || ""), myKey = here.get("fs") !== "1" ? "" : here.get("streamify") ? "streamify" : here.get("token") ? "token" : "", myId = here.get(myKey) || "";
  const myFeed = myKey === "token" ? "/api/overlay/stream" : "/streamify/live";
  let following = false;
  function follow(es) {
    following = true;
    es.addEventListener("look", ev => {
      let at = 0; try { at = Number(JSON.parse(ev.data)[location.pathname]) || 0; } catch { return; }
      if (at > (Number(here.get("lv")) || 0)) location.replace(`${location.pathname}?${myKey}=${encodeURIComponent(myId)}&studio=1${here.get("lp") ? "&lp=" + encodeURIComponent(here.get("lp")) : ""}`);
    });
  }
  // overlays with no music feed of their own still need to hear about it
  if (myId && root.addEventListener) root.addEventListener("load", () => setTimeout(() => { if (!following && root.EventSource) live(`${myFeed}?${myKey === "token" ? "token" : "sid"}=${encodeURIComponent(myId)}`); }, 800));

  root.VizKit = { live, PALETTES, SHAPES, draw, smooth, beat, pulse, listen, fold, fakeLevels, fromBox, coverColors, energy, alpha, sampleAt, localLevels };
})(window);
