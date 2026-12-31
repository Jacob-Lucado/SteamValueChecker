/* global VizKit */
// The flat visualizer scenes, drawn from the same 24 sound bands everywhere: the full-screen visualizer and the giant screens in Hometown.
(root => {
  "use strict";
  const SCENES = ["tunnel", "warp", "orbit", "skyline", "aurora", "fountain", "horizon", "kaleido", "rain", "lava", "cover", "spiral", "scope", "plasma", "hexes", "fireworks", "bloom", "ribbons", "caps", "stubs", "stacks"], BANDS = 24;
  /** Draws on one canvas. Each canvas needs its own, because most scenes build on the picture before. */
  function create(cv, { clear = false } = {}) {
    const ctx = cv.getContext("2d"), cfg = { clear }; let W = 0, H = 0, dpr = 1, A = "#4da3ff", B = "#7c6cff", cur = new Float32Array(BANDS), beat = 0, coverImg = null, was = "", title = "";
    const R = (a, b) => a + Math.random() * (b - a);
    const parts = [], stars = Array.from({ length: 500 }, () => ({ x: R(-1, 1), y: R(-1, 1), z: R(0.05, 1) })), drops = [];
    const glyphs = "アイウエオカキクケコサシスセソタチツテトナニヌネノ01234567890♪♫";
    let rot = 0, travel = 0;
    const lowRes = document.createElement("canvas"), lr = lowRes.getContext("2d"); lowRes.width = 96; lowRes.height = 54;

    function fade(a) { ctx.fillStyle = cfg.clear ? `rgba(0,0,0,${a})` : `rgba(0,0,0,${a})`; if (cfg.clear) { ctx.globalCompositeOperation = "destination-out"; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over"; } else ctx.fillRect(0, 0, W, H); }
    const al = VizKit.alpha, S = (x) => VizKit.sampleAt(cur, Math.max(0, Math.min(1, x)));

    const draw = {
      tunnel(t, e) {
        fade(0.25); travel += 0.004 + e * 0.03; const cx = W / 2, cy = H / 2, max = Math.hypot(W, H) / 2;
        for (let i = 0; i < 26; i++) {
          const z = ((i / 26 + travel) % 1), r = z ** 2.2 * max, sides = 6, v = S(i / 26);
          ctx.strokeStyle = al(i % 2 ? A : B, 0.15 + z * 0.8); ctx.lineWidth = (1 + z * 6 + v * 8) * dpr; ctx.beginPath();
          for (let k = 0; k <= sides; k++) { const ang = (k / sides) * Math.PI * 2 + rot + z; ctx.lineTo(cx + Math.cos(ang) * r * (1 + v * 0.2), cy + Math.sin(ang) * r * (1 + v * 0.2)); }
          ctx.stroke();
        }
        rot += 0.003 + beat * 0.03;
      },
      warp(t, e) {
        fade(0.3); const cx = W / 2, cy = H / 2, sp = 0.004 + e * 0.05 + beat * 0.03;
        for (const s of stars) {
          const px = cx + (s.x / s.z) * W * 0.5, py = cy + (s.y / s.z) * H * 0.5; s.z -= sp;
          if (s.z <= 0.02 || px < 0 || px > W || py < 0 || py > H) { s.x = R(-1, 1); s.y = R(-1, 1); s.z = 1; continue; }
          const nx = cx + (s.x / s.z) * W * 0.5, ny = cy + (s.y / s.z) * H * 0.5;
          ctx.strokeStyle = al(s.x > 0 ? A : B, Math.min(1, (1 - s.z) * 1.4)); ctx.lineWidth = (1 - s.z) * 3 * dpr; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
        }
      },
      orbit(t, e) {
        fade(0.35); const cx = W / 2, cy = H / 2, base = Math.min(W, H) * (0.2 + beat * 0.015);
        if (coverImg) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, base * 0.9, 0, 7); ctx.clip(); ctx.translate(cx, cy); ctx.rotate(rot * 0.3); ctx.drawImage(coverImg, -base * 0.9, -base * 0.9, base * 1.8, base * 1.8); ctx.restore(); }
        else { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, base); g.addColorStop(0, al(A, 0.6)); g.addColorStop(1, al(B, 0.1)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, base * 0.9, 0, 7); ctx.fill(); }
        const N = 120; ctx.lineCap = "round";
        for (let i = 0; i < N; i++) {
          const ang = (i / N) * Math.PI * 2 - Math.PI / 2 + rot * 0.2, v = S(Math.abs(i / N - 0.5) * 2), len = base * (0.05 + v * 0.9);
          ctx.strokeStyle = i % 2 ? A : B; ctx.lineWidth = 4 * dpr; ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * base, cy + Math.sin(ang) * base); ctx.lineTo(cx + Math.cos(ang) * (base + len), cy + Math.sin(ang) * (base + len)); ctx.stroke();
        }
        for (let k = 0; k < 3; k++) { ctx.strokeStyle = al(A, 0.25 - k * 0.07); ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(cx, cy, base * (1.9 + k * 0.35 + e * 0.3), 0, 7); ctx.stroke(); }
        rot += 0.01 + beat * 0.05;
      },
      skyline(t) {
        ctx.fillStyle = "#000"; if (!cfg.clear) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, al(B, 0.35)); g.addColorStop(0.6, "#05060c"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } else ctx.clearRect(0, 0, W, H);
        const N = 64, bw = W / N, ground = H * 0.68;
        for (let i = 0; i < N; i++) {
          const v = S(Math.abs(i / N - 0.5) * 2), bh = (0.08 + v * 0.55) * H, x = i * bw;
          ctx.fillStyle = al(A, 0.85); ctx.fillRect(x + 1, ground - bh, bw - 2, bh);
          for (let y = ground - bh + 8 * dpr; y < ground - 6 * dpr; y += 14 * dpr) if ((i * 7 + Math.floor(y)) % 5 === 0) { ctx.fillStyle = al("#ffffff", 0.5); ctx.fillRect(x + bw * 0.3, y, bw * 0.15, 5 * dpr); }
          const g = ctx.createLinearGradient(0, ground, 0, ground + bh * 0.7); g.addColorStop(0, al(A, 0.35)); g.addColorStop(1, al(A, 0)); ctx.fillStyle = g; ctx.fillRect(x + 1, ground, bw - 2, bh * 0.7);
        }
        ctx.fillStyle = al(B, 0.6); ctx.fillRect(0, ground, W, 2 * dpr);
      },
      aurora(t, e) {
        fade(0.12);
        for (let L = 0; L < 5; L++) {
          ctx.beginPath(); const yb = H * (0.3 + L * 0.08);
          for (let x = 0; x <= W; x += 10 * dpr) { const k = x / W, y = yb + Math.sin(k * 6 + t * (0.4 + L * 0.15) + L) * H * 0.08 * (1 + S(k) * 2) - S(k) * H * 0.15; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
          const g = ctx.createLinearGradient(0, yb - H * 0.2, 0, yb + H * 0.4); g.addColorStop(0, al(L % 2 ? A : B, 0.12 + e * 0.15)); g.addColorStop(1, al(L % 2 ? B : A, 0)); ctx.fillStyle = g; ctx.fill();
        }
      },
      fountain(t, e) {
        fade(0.2);
        const n = Math.floor(2 + e * 14 + beat * 30);
        for (let i = 0; i < n && parts.length < 1500; i++) { const band = Math.floor(R(0, BANDS)); parts.push({ x: W / 2 + R(-W * 0.02, W * 0.02), y: H, vx: R(-1, 1) * (3 + band * 0.4) * dpr, vy: -R(8, 16 + cur[band] * 22) * dpr, life: 1, c: band < 12 ? A : B, r: R(2, 5) * dpr }); }
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.35 * dpr; p.life -= 0.008; if (p.life <= 0 || p.y > H + 20) { parts.splice(i, 1); continue; } ctx.fillStyle = al(p.c, p.life); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      },
      horizon(t, e) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#08021a"); g.addColorStop(0.55, al(B, 0.55)); g.addColorStop(0.56, "#05010f"); g.addColorStop(1, "#000"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const cx = W / 2, hz = H * 0.55, sr = H * (0.22 + e * 0.04); const sg = ctx.createLinearGradient(0, hz - sr, 0, hz); sg.addColorStop(0, "#ffd36b"); sg.addColorStop(1, A); ctx.fillStyle = sg;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, hz, sr, Math.PI, 0); ctx.clip(); ctx.fillRect(cx - sr, hz - sr, sr * 2, sr);
        ctx.fillStyle = "#08021a"; for (let k = 0; k < 7; k++) ctx.fillRect(cx - sr, hz - sr * 0.45 + k * sr * 0.07, sr * 2, (k + 1) * sr * 0.012); ctx.restore();
        // mountains are the spectrum
        ctx.beginPath(); ctx.moveTo(0, hz); for (let i = 0; i <= 40; i++) ctx.lineTo((i / 40) * W, hz - S(Math.abs(i / 40 - 0.5) * 2) * H * 0.22 * (i % 2 ? 1 : 0.55)); ctx.lineTo(W, hz); ctx.fillStyle = "#12052a"; ctx.fill(); ctx.strokeStyle = A; ctx.lineWidth = 2 * dpr; ctx.stroke();
        travel = (travel + 0.01 + e * 0.04) % 1; ctx.strokeStyle = al(B, 0.9); ctx.lineWidth = 1.5 * dpr;
        for (let i = 0; i < 18; i++) { const z = ((i + travel) / 18) ** 2, y = hz + z * (H - hz); ctx.globalAlpha = z; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ctx.globalAlpha = 1; for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(cx + i * W * 0.012, hz); ctx.lineTo(cx + i * W * 0.12, H); ctx.stroke(); }
      },
      kaleido(t, e) {
        fade(0.18); const cx = W / 2, cy = H / 2, seg = 12, r0 = Math.min(W, H) * 0.08;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
        for (let s = 0; s < seg; s++) {
          ctx.rotate((Math.PI * 2) / seg); ctx.save(); if (s % 2) ctx.scale(1, -1);
          for (let i = 0; i < BANDS; i++) { const v = cur[i], d = r0 + i * Math.min(W, H) * 0.018; ctx.fillStyle = al(i % 3 ? A : B, 0.3 + v * 0.7); ctx.beginPath(); ctx.arc(d, v * d * 0.35, (2 + v * 10) * dpr, 0, 7); ctx.fill(); }
          ctx.restore();
        }
        ctx.restore(); rot += 0.004 + e * 0.02;
      },
      rain(t, e) {
        fade(0.12); const fs = 18 * dpr, cols = Math.ceil(W / fs);
        while (drops.length < cols) drops.push({ y: R(-H, 0), s: R(0.5, 1.5) });
        ctx.font = `${fs}px monospace`;
        for (let i = 0; i < cols; i++) {
          const d = drops[i], v = S(i / cols); d.y += (2 + d.s * 4 + v * 14 + beat * 10) * dpr;
          ctx.fillStyle = v > 0.6 ? "#fff" : al(i % 4 ? A : B, 0.6 + v * 0.4); ctx.fillText(glyphs[(Math.floor(d.y / fs) + i) % glyphs.length], i * fs, d.y);
          if (d.y > H + R(0, H * 0.5)) d.y = R(-200, 0);
        }
      },
      lava(t, e) {
        if (!cfg.clear) { ctx.fillStyle = "#05030a"; ctx.fillRect(0, 0, W, H); } else ctx.clearRect(0, 0, W, H);
        ctx.save(); ctx.filter = `blur(${30 * dpr}px)`; ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 9; i++) { const v = cur[i * 2], x = W * (0.5 + 0.38 * Math.sin(t * 0.21 * (1 + i * 0.13) + i)), y = H * (0.5 + 0.38 * Math.cos(t * 0.17 * (1 + i * 0.1) + i * 2)), r = Math.min(W, H) * (0.08 + v * 0.14);
          ctx.fillStyle = al(i % 2 ? A : B, 0.75); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
        ctx.restore();
      },
      cover(t, e) {
        if (coverImg) { const z = 1.15 + beat * 0.05 + e * 0.05, s = Math.max(W, H) * z; ctx.save(); ctx.filter = `blur(${24 * dpr}px) brightness(.55) saturate(1.4)`; ctx.drawImage(coverImg, (W - s) / 2, (H - s) / 2, s, s); ctx.restore(); }
        else { ctx.fillStyle = "#07090f"; ctx.fillRect(0, 0, W, H); }
  const size = Math.min(W, H) * 0.42 * (1 + beat * 0.02);
        if (!coverImg) { // no picture for this song: a record instead, with its name in the middle
          const cx = W / 2, cy = H * 0.42, r = size * 0.56, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.6); g.addColorStop(0, al(A, 0.3 + beat * 0.15)); g.addColorStop(1, al(B, 0.05)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#0b0c12"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
          ctx.lineWidth = dpr; for (let i = 0; i < 9; i++) { ctx.strokeStyle = al(i % 2 ? A : B, 0.12 + cur[i * 2] * 0.5); ctx.beginPath(); ctx.arc(cx, cy, r * (0.46 + i * 0.058), 0, 7); ctx.stroke(); } const m = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); m.addColorStop(0.3, A); m.addColorStop(0.7, B); ctx.fillStyle = m; ctx.beginPath(); ctx.arc(cx, cy, r * 0.4, 0, 7); ctx.fill(); ctx.fillStyle = "#0b0c12"; ctx.beginPath(); ctx.arc(cx, cy, r * 0.05, 0, 7); ctx.fill();
          if (title) { ctx.fillStyle = "#fff"; ctx.font = `800 ${H * 0.05}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillText(title, cx, H * 0.08 + H * 0.02, W * 0.9); }
        } if (coverImg) { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 60 * dpr; ctx.drawImage(coverImg, (W - size) / 2, H * 0.42 - size / 2, size, size); ctx.restore(); }
        ctx.save(); ctx.translate(0, H * 0.72); VizKit.draw(ctx, "mirror", cur, W, H * 0.25, { accent: A, accent2: B, dpr, t }); ctx.restore();
      },
      spiral(t, e) {
        fade(0.2); const cx = W / 2, cy = H / 2, N = 360;
        for (let i = 0; i < N; i++) { const k = i / N, ang = k * Math.PI * 16 + rot, d = k * Math.min(W, H) * 0.48, v = S(k); ctx.fillStyle = al(i % 2 ? A : B, 0.3 + v * 0.7); ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, (1 + v * 7) * dpr, 0, 7); ctx.fill(); }
        rot += 0.006 + e * 0.04;
      },
      scope(t, e) {
        fade(0.15); const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.35; ctx.lineWidth = 2.5 * dpr; ctx.shadowBlur = 20 * dpr;
        for (let L = 0; L < 2; L++) { ctx.strokeStyle = L ? B : A; ctx.shadowColor = ctx.strokeStyle; ctx.beginPath();
          for (let i = 0; i <= 400; i++) { const k = i / 400, a1 = k * Math.PI * 2 * 3 + t * (L ? 0.7 : 0.5), a2 = k * Math.PI * 2 * (4 + L) + t, v = S(k); const x = cx + Math.sin(a1) * r * (0.5 + v * 0.6), y = cy + Math.sin(a2) * r * (0.5 + cur[2] * 0.6); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke(); }
        ctx.shadowBlur = 0;
      },
      plasma(t, e) {
        const img = lr.createImageData(96, 54), [ar, ag, ab] = [1, 3, 5].map(i => parseInt(A.slice(i, i + 2), 16)), [br, bg, bb] = [1, 3, 5].map(i => parseInt(B.slice(i, i + 2), 16)), sp = t * (0.6 + e);
        for (let y = 0; y < 54; y++) for (let x = 0; x < 96; x++) {
          const v = (Math.sin(x * 0.09 + sp) + Math.sin(y * 0.11 - sp * 0.8) + Math.sin((x + y) * 0.07 + sp * 1.3) + Math.sin(Math.hypot(x - 48, y - 27) * 0.15 - sp * 2) * (1 + cur[1])) / 4, k = (v + 1) / 2, o = (y * 96 + x) * 4,
            l = 0.12 + 0.88 * Math.min(1, Math.abs(v) * (1.15 + cur[1] * 0.6)), q2 = cfg.clear ? 1 : l;
          img.data[o] = (ar * k + br * (1 - k)) * q2; img.data[o + 1] = (ag * k + bg * (1 - k)) * q2; img.data[o + 2] = (ab * k + bb * (1 - k)) * q2; img.data[o + 3] = cfg.clear ? 255 * l : 255;
        }
        lr.putImageData(img, 0, 0); if (cfg.clear) ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = true; ctx.drawImage(lowRes, 0, 0, W, H);
      },
      hexes(t, e) {
        if (!cfg.clear) { ctx.fillStyle = "#04060b"; ctx.fillRect(0, 0, W, H); } else ctx.clearRect(0, 0, W, H);
        const s = 38 * dpr, hw = s * Math.sqrt(3), cols = Math.ceil(W / hw) + 1, rows = Math.ceil(H / (s * 1.5)) + 1;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const x = c * hw + (r % 2) * hw / 2, y = r * s * 1.5, d = Math.hypot(x - W / 2, y - H / 2) / Math.hypot(W / 2, H / 2), v = S(d);
          ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(x + Math.cos(a) * s * 0.92, y + Math.sin(a) * s * 0.92); } ctx.closePath();
          ctx.fillStyle = al(d < 0.5 ? A : B, v ** 1.4 * 0.95); ctx.fill(); ctx.strokeStyle = al(A, 0.08 + v * 0.3); ctx.lineWidth = 1.5 * dpr; ctx.stroke();
        }
      },
      fireworks(t, e) {
        fade(0.16);
        if (beat > 0.6 && parts.length < 1400) { const x = R(W * 0.15, W * 0.85), y = R(H * 0.15, H * 0.55), c = Math.random() < 0.5 ? A : B; for (let i = 0; i < 90; i++) { const a = R(0, 7), sp = R(2, 9) * dpr; parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c, r: 2.2 * dpr }); } }
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.08 * dpr; p.life -= 0.012; if (p.life <= 0) { parts.splice(i, 1); continue; } ctx.fillStyle = al(p.c, p.life); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate(0, H * 0.85); VizKit.draw(ctx, "area", cur, W, H * 0.15, { accent: A, accent2: B, dpr, t }); ctx.restore();
      },
      bloom(t, e) {
        fade(0.25); const cx = W / 2, cy = H / 2;
        for (let p = 0; p < 6; p++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot + (p * Math.PI) / 3);
          // out along one side of the petal and back along the other
          const m = Math.min(W, H); ctx.beginPath(); for (let i = 0; i <= 120; i++) { const k = i > 60 ? (120 - i) / 60 : i / 60; ctx.lineTo((i > 60 ? -1 : 1) * Math.sin(k ** 1.5 * Math.PI) * m * (0.07 + cur[p * 3] * 0.13 + S(k) * 0.035), k * m * (0.34 + cur[p * 3 + 1] * 0.13)); } ctx.closePath();
          ctx.strokeStyle = al(p % 2 ? A : B, 0.9); ctx.fillStyle = al(p % 2 ? A : B, 0.05 + beat * 0.12); ctx.fill(); ctx.lineWidth = 3 * dpr; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18 * dpr; ctx.stroke(); ctx.restore(); }
        rot += 0.003 + beat * 0.02;
      },
      ribbons(t, e) {
        fade(0.1);
        for (let L = 0; L < 6; L++) { ctx.beginPath(); for (let x = 0; x <= W; x += 8 * dpr) { const k = x / W, y = H / 2 + Math.sin(k * (3 + L) + t * (0.6 + L * 0.2)) * H * 0.25 * (0.3 + S(VizKit.fold(k + L / 6))) + (L - 2.5) * H * 0.03; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.strokeStyle = al(L % 2 ? A : B, 0.55); ctx.lineWidth = (2 + cur[L * 3] * 6) * dpr; ctx.stroke(); }
      },
      // a row of tall keycaps, seen from the front, lit from below
      caps(t) {
        ctx.clearRect(0, 0, W, H); if (!cfg.clear) ground(); const n = 24, w = W * 0.9 / n, x0 = W * 0.05, base = H * 0.86;
        for (let i = 0; i < n; i++) { const k = cur[i], lift = k * H * 0.56 + Math.sin(t * 1.3 + i * 0.5) * H * 0.006, x = x0 + i * w, y = base - lift, c = i % 2 ? A : B, p = w * 0.07;
          const g = ctx.createLinearGradient(0, y, 0, base); g.addColorStop(0, al(c, 0.95)); g.addColorStop(1, al(c, 0.12)); ctx.fillStyle = g; ctx.fillRect(x + w * 0.2, y, w * 0.6, base - y);
          ctx.fillStyle = al(c, 0.55); slab(x + p, y - w * 0.52, w - p * 2, w * 0.66, w * 0.12); ctx.fillStyle = "#f3f6fb"; slab(x + w * 0.17, y - w * 0.58, w * 0.66, w * 0.5, w * 0.1); ctx.fillStyle = al(c, 0.3 + k * 0.7); slab(x + w * 0.17, y - w * 0.58, w * 0.66, w * 0.5, w * 0.1);
          ctx.fillStyle = "#0b101c"; ctx.font = `800 ${w * 0.3}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillText("QWERTYUIOPASDFGHJKLZXCVB"[i], x + w / 2, y - w * 0.22); }
      },
      // price tags on strings that swing, and jump when their note does
      stubs(t) {
        ctx.clearRect(0, 0, W, H); if (!cfg.clear) ground(); const paper = [A, "#ffd23f", B, "#f4f0e6"], off = ["-75%", "-50%", "FREE", "-90%", "-33%", "-66%", "KEY", "-80%"], n = 12, w = W / n;
        for (let i = 0; i < 24; i++) { const k = cur[i], row = i >= n ? 1 : 0, x = (i % n + (row ? 0.75 : 0.25)) * w, top = -H * 0.02, len = H * (row ? 0.56 : 0.2) + k * H * 0.2, sw = Math.sin(t * 1.7 + i * 1.3) * (0.05 + k * 0.22), s = w * (0.4 + k * 0.12);
          ctx.save(); ctx.translate(x, top); ctx.rotate(sw); ctx.strokeStyle = "#e9e2d088"; ctx.lineWidth = Math.max(1, dpr); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke(); ctx.translate(0, len); ctx.fillStyle = paper[i % 4]; ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.12); ctx.lineTo(s * 0.45, -s * 0.12); ctx.lineTo(s, s * 0.45); ctx.lineTo(s, s * 1.9); ctx.lineTo(-s, s * 1.9); ctx.lineTo(-s, s * 0.45); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#0b101c"; ctx.beginPath(); ctx.arc(0, s * 0.18, s * 0.11, 0, 7); ctx.fill(); ctx.font = `900 ${s * 0.66}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.fillText(off[i % 8], 0, s * 1.32, s * 1.8); ctx.restore(); }
      },
      // casino chips in stacks; the top one hops
      stacks() {
        ctx.clearRect(0, 0, W, H); if (!cfg.clear) { ground(); ctx.fillStyle = "#12502f"; ctx.fillRect(0, H * 0.84, W, H * 0.16); ctx.fillStyle = "#e0a93a"; ctx.fillRect(0, H * 0.84, W, H * 0.006); } const n = 24, w = W * 0.92 / n, x0 = W * 0.04, hh = w * 0.2, tone = [A, "#f4f0e6", B, "#e0a93a"];
        for (let i = 0; i < n; i++) { const m = 1 + Math.round(cur[i] * H * 0.6 / hh), hop = Math.max(0, cur[i] - 0.45) * w * 0.9; for (let q = 0; q < m; q++) { const last = q === m - 1, x = x0 + i * w + w * 0.07, y = H * 0.86 - q * hh - (last ? hop : 0), c = tone[i % 4]; ctx.fillStyle = c; slab(x, y - hh, w * 0.86, hh * 0.92, hh * 0.3); ctx.fillStyle = c === "#f4f0e6" ? "#c8263c" : "#ffffffdd"; for (let e = 0; e < 3; e++) ctx.fillRect(x + w * (0.08 + e * 0.29), y - hh, w * 0.12, hh * 0.92); ctx.fillStyle = "#0003"; ctx.fillRect(x, y - hh * 0.22, w * 0.86, hh * 0.14); } }
      }
    };
    const slab = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
    const ground = () => { const g = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, "#1a2238"); g.addColorStop(1, "#070a12"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
    return {
      /** One picture. t is the time in seconds, dpr how thick lines are. False when it isn't a flat scene. */
      render(id, s) {
        if (!draw[id]) return false; W = cv.width; H = cv.height; dpr = s.dpr ?? 1; cur = s.cur; beat = s.beat ?? 0; A = s.a; B = s.b; coverImg = s.img ?? null; title = s.title ?? "";
        if (was !== id) { was = id; parts.length = 0; ctx.clearRect(0, 0, W, H); if (!clear) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); } }
        ctx.textAlign = "start"; draw[id](s.t, s.e ?? 0); return true;
      },
      wipe() { was = ""; }
    };
  }
  root.VizFlat = { SCENES, create };
})(window);
