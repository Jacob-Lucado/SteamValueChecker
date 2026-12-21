/* global VizKit */
// A border for your webcam that moves to the music: it glows and swells with the bass, takes its colors from the song's
// cover (or a palette), and comes in a few styles. Size the browser source to the camera and lay it on top.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    shape: pick("shape", ["round", "rect", "circle", "hex"], "round"), style: pick("style", ["glow", "eq", "neon", "rainbow", "rings", "plasma", "orbit"], "glow"),
    pal: q.get("pal") === "cover" ? "cover" : pick("pal", Object.keys(VizKit.PALETTES), "midnight"),
    thick: Math.max(2, Math.min(30, Number(q.get("thick")) || 8)), radius: Math.max(0, Math.min(200, Number(q.get("radius")) || 28)), react: Math.max(0, Math.min(2, q.has("react") ? Number(q.get("react")) : 1))
  };
  if (cfg.demo) document.body.classList.add("demo");
  const pal = VizKit.PALETTES[cfg.pal === "cover" ? "midnight" : cfg.pal];
  let A = pal[0], B = pal[1];
  const cv = document.getElementById("c"), ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1, pts = [];

  // ----- the frame's outline as a list of points, each with its outward direction -----
  function outline() {
    const pad = Math.max(cfg.thick * 2, 6) * dpr + (cfg.style === "eq" ? 46 * dpr : 0), x0 = pad, y0 = pad, x1 = W - pad, y1 = H - pad, out = [];
    const line = (ax, ay, bx, by) => { const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / (5 * dpr))); for (let i = 0; i < n; i++) out.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
    const arc = (cx, cy, r, a0, a1) => { const n = Math.max(4, Math.ceil(r * Math.abs(a1 - a0) / (5 * dpr))); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    if (cfg.shape === "circle") { const r = Math.min(x1 - x0, y1 - y0) / 2; arc(W / 2, H / 2, r, -Math.PI / 2, Math.PI * 1.5); }
    else if (cfg.shape === "hex") { const cx = W / 2, cy = H / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, v = []; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; v.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } for (let i = 0; i < 6; i++) line(...v[i], ...v[(i + 1) % 6]); }
    else {
      const r = Math.min(cfg.shape === "rect" ? 4 * dpr : cfg.radius * dpr, (x1 - x0) / 2, (y1 - y0) / 2);
      line(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0 + r, r, -Math.PI / 2, 0);
      line(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, r, 0, Math.PI / 2);
      line(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI);
      line(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5);
    }
    const cx = W / 2, cy = H / 2;
    pts = out.map((p, i) => {
      const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length];
      let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if ((p[0] - cx) * nx + (p[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
      return { x: p[0], y: p[1], nx, ny, t: i / out.length };
    });
  }
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; outline(); };
  addEventListener("resize", size); size();
  const trace = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };

  // ----- the music -----
  const BANDS = 24, cur = new Float32Array(BANDS), aim = new Float32Array(BANDS);
  let playing = cfg.demo, vAt = 0, bassAvg = 0, lastBeat = 0;
  const rings = [], sparks = [];
  // supporter styles show while the streamer's pass is active; otherwise the frame glows
  const PRO = ["plasma", "orbit"];
  let shownStyle = cfg.style;
  function frame(ms) {
    requestAnimationFrame(frame);
    const t = ms / 1000;
    if (playing && performance.now() - vAt > 2000) VizKit.fakeLevels(aim, t, 0.8);
    VizKit.smooth(cur, aim, playing);
    const bass = VizKit.energy(cur, 0, 4) * cfg.react, all = VizKit.energy(cur, 0, BANDS);
    bassAvg += (bass - bassAvg) * 0.05;
    if (playing && bass > bassAvg * 1.3 && bass > 0.3 && ms - lastBeat > 300) { lastBeat = ms; if (cfg.style === "rings") rings.push({ k: 0 }); }
    ctx.clearRect(0, 0, W, H);
    const th = cfg.thick * dpr * (1 + bass * 0.6);
    const g = ctx.createLinearGradient(0, 0, W, H), turn = (Math.sin(t * 0.4) + 1) / 2;
    g.addColorStop(0, A); g.addColorStop(0.5 + 0.4 * (turn - 0.5), B); g.addColorStop(1, A);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const style = shownStyle;
    if (style === "glow" || style === "rings") {
      ctx.save(); ctx.shadowColor = A; ctx.shadowBlur = (14 + bass * 50) * dpr; ctx.strokeStyle = g; ctx.lineWidth = th; trace(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = VizKit.alpha("#ffffff", 0.35 + bass * 0.4); ctx.lineWidth = Math.max(1, th * 0.25); trace(); ctx.stroke();
      if (style === "rings") for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.k += 0.025; if (r.k >= 1) { rings.splice(i, 1); continue; }
        const off = r.k * 34 * dpr; ctx.globalAlpha = (1 - r.k) * 0.8; ctx.strokeStyle = r.k < 0.5 ? A : B; ctx.lineWidth = Math.max(1, th * (1 - r.k) * 0.6);
        ctx.beginPath(); pts.forEach((p, j) => { const x = p.x + p.nx * off, y = p.y + p.ny * off; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
      }
    } else if (style === "eq") {
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(2, th * 0.5); trace(); ctx.stroke();
      const step = Math.max(1, Math.round(pts.length / 160)), maxL = 42 * dpr;
      for (let i = 0; i < pts.length; i += step) {
        const p = pts[i], f = Math.abs(((p.t * 2 + t * 0.05) % 2) - 1), v = VizKit.sampleAt(cur, f), L = 3 * dpr + v * maxL;
        ctx.strokeStyle = f < 0.5 ? A : B; ctx.lineWidth = Math.max(2, 3 * dpr); ctx.globalAlpha = 0.55 + v * 0.45;
        ctx.beginPath(); ctx.moveTo(p.x + p.nx * th * 0.4, p.y + p.ny * th * 0.4); ctx.lineTo(p.x + p.nx * (th * 0.4 + L), p.y + p.ny * (th * 0.4 + L)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (style === "neon") {
      ctx.save(); ctx.setLineDash([22 * dpr, 14 * dpr]); ctx.lineDashOffset = -t * (60 + all * 240) * dpr;
      ctx.shadowColor = B; ctx.shadowBlur = (10 + bass * 40) * dpr; ctx.strokeStyle = B; ctx.lineWidth = th; trace(); ctx.stroke();
      ctx.lineDashOffset = t * (40 + all * 200) * dpr; ctx.shadowColor = A; ctx.strokeStyle = A; ctx.lineWidth = th * 0.55; trace(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = Math.max(1, th * 0.18); trace(); ctx.stroke();
    } else if (style === "plasma") {
      // flowing color along the frame, each stretch lit by its own part of the music
      const step = Math.max(1, Math.round(pts.length / 220));
      for (let i = 0; i < pts.length; i += step) {
        const p = pts[i], n = pts[(i + step) % pts.length], f = (p.t + t * 0.08) % 1, v = VizKit.sampleAt(cur, Math.abs(f * 2 - 1));
        ctx.strokeStyle = `hsl(${(f * 360 + t * 40) % 360},90%,${55 + v * 20}%)`; ctx.lineWidth = th * (0.7 + v * 0.9); ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = (8 + v * 30) * dpr;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(n.x, n.y); ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else if (style === "orbit") {
      // a thin rail with sparks racing round it, faster and brighter on the beat
      ctx.strokeStyle = VizKit.alpha(A, 0.5); ctx.lineWidth = Math.max(1, th * 0.35); trace(); ctx.stroke();
      if (!sparks.length) for (let i = 0; i < 26; i++) sparks.push({ p: Math.random(), v: 0.0006 + Math.random() * 0.0012, s: 0.5 + Math.random(), c: i % 2 });
      for (const k of sparks) {
        k.p = (k.p + k.v * (1 + bass * 6)) % 1;
        for (let tail = 0; tail < 8; tail++) {
          const q2 = pts[Math.floor(((k.p - tail * 0.002 + 1) % 1) * pts.length)];
          ctx.globalAlpha = (1 - tail / 8) * (0.5 + bass * 0.5); ctx.fillStyle = k.c ? A : B;
          ctx.beginPath(); ctx.arc(q2.x, q2.y, (th * 0.45 + bass * th * 0.6) * k.s * (1 - tail / 10), 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    } else if (style === "rainbow") {
      const cg = ctx.createConicGradient ? ctx.createConicGradient(t * (0.6 + all * 2), W / 2, H / 2) : null;
      if (cg) for (let i = 0; i <= 6; i++) cg.addColorStop(i / 6, `hsl(${i * 60},95%,62%)`);
      ctx.save(); ctx.shadowColor = `hsl(${(t * 80) % 360},95%,60%)`; ctx.shadowBlur = (12 + bass * 45) * dpr; ctx.strokeStyle = cg || g; ctx.lineWidth = th; trace(); ctx.stroke(); ctx.restore();
    }
  }
  requestAnimationFrame(frame);

  // ----- feeds -----
  const onNp = n => {
    playing = Boolean(n.on && n.playing && !n.paused);
    if (PRO.includes(cfg.style) && n.pro !== undefined) shownStyle = n.pro ? cfg.style : "glow";
    if (cfg.pal === "cover" && n.thumb && n.thumb !== onNp.last) { onNp.last = n.thumb; VizKit.coverColors(n.thumb).then(c => { if (c) { A = c[0]; B = c[1]; } }); }
  };
  const onViz = m => { try { const bin = atob(m.d), n = Math.floor(bin.length / BANDS); if (!n) return; const o = (n - 1) * BANDS; for (let b = 0; b < BANDS; b++) aim[b] = bin.charCodeAt(o + b) / 255; vAt = performance.now(); } catch { /* skip */ } };
  if (!cfg.demo && (cfg.sfy || cfg.token) && window.EventSource) {
    const es = new EventSource(cfg.sfy ? `/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1` : `/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    es.addEventListener("viz", ev => { try { onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    if (cfg.sfy) VizKit.localLevels(v => { for (let b = 0; b < BANDS; b++) aim[b] = v[b] / 255; vAt = performance.now(); }, q.get("lp"));
  }
})();
