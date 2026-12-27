// Draws an ad at any size: the picture, then the words, shrunk together until everything fits. Signs, screens and the corner box all use it.
const font = (w, s, f) => `${w} ${Math.round(s)}px ${f}`, HEAD = "'Lilita One', Impact, sans-serif", BODY = "Inter, 'Segoe UI', sans-serif", pics = new Map();
export const picture = src => { if (!src) return Promise.resolve(null); if (!pics.has(src)) { pics.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { pics.delete(src); ok(null); }; i.src = src; })); if (pics.size > 40) pics.delete(pics.keys().next().value); } return pics.get(src); };
const lines = (g, text, max) => { const L = []; let at = ""; for (const w of String(text ?? "").split(/\s+/).filter(Boolean)) { const n = at ? `${at} ${w}` : w; if (at && g.measureText(n).width > max) { L.push(at); at = w; } else at = n; } if (at) L.push(at); return L; };
/** Lays the words out in a box. Tries big first and comes down until the title, the line under it and the button all fit without touching. */
function fit(g, ad, w, h, big) {
  for (let s = big; s > 9; s *= 0.94) {
    g.font = font(400, s, HEAD); const T = lines(g, ad.title, w), wide = Math.max(0, ...T.map(l => g.measureText(l).width)), sub = Math.max(s * 0.44, Math.min(s, 12)); g.font = font(600, sub, BODY); const S = ad.text ? lines(g, ad.text, w) : [], subW = Math.max(0, ...S.map(l => g.measureText(l).width)), btn = ad.button ? sub * 2.35 : 0;
    const high = T.length * s * 1.02 + (S.length ? s * 0.2 + S.length * sub * 1.28 : 0) + (btn ? s * 0.42 + btn : 0); if (high <= h && wide <= w && subW <= w && T.length <= 4) return { s, sub, T, S, btn, high };
  } return null;
}
const over = (g, i, x, y, w, h, ax, ay) => { const k = Math.max(w / i.width, h / i.height), W = i.width * k, H = i.height * k; g.drawImage(i, x + (w - W) * ax, y + (h - H) * ay, W, H); };
let ready = null; const fonts = () => ready ??= (async () => { if (![...document.fonts].some(f => /Lilita/.test(f.family))) document.fonts.add(new FontFace("Lilita One", "url(/studio/fonts/lilita-one-latin-400-normal.woff2)")); await Promise.all([document.fonts.load("80px 'Lilita One'"), document.fonts.load("700 40px Inter")]); })().catch(() => { /* the fallback's fine */ });
/** head: how much of the top to keep clear, for a corner box with buttons up there. */
export async function paint(c, ad, head = 0) {
  await fonts();
  const i = await picture(ad.image), g = c.getContext("2d"), W = c.width, H = c.height, [a = "#1b1f4a", b = "#6d5cff"] = ad.colors ?? [], tall = W / H < 1.55; g.clearRect(0, 0, W, H); const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, W, H);
  if (i) over(g, i, 0, 0, W, H, ad.kind === "image" ? 0.5 : tall ? 0.86 : 1, ad.kind === "image" ? 0.5 : 0.3); if (ad.kind === "image" && !ad.title) return c;
  const pad = Math.min(W, H) * 0.075, sh = tall || ad.kind === "image" ? g.createLinearGradient(0, H * 0.28, 0, H) : g.createLinearGradient(0, 0, W * 0.66, 0); if (tall || ad.kind === "image") { sh.addColorStop(0, a + "00"); sh.addColorStop(0.5, a + "d8"); sh.addColorStop(1, a); } else { sh.addColorStop(0, a + "f2"); sh.addColorStop(0.62, a + "b0"); sh.addColorStop(1, a + "00"); } g.fillStyle = sh; g.fillRect(0, 0, W, H);
  const w = tall ? W - pad * 2 : W * 0.53, f = fit(g, ad, w, tall ? H * 0.52 : H * (1 - head) - pad * (head ? 1.3 : 2), tall ? H * 0.15 : Math.min(H * 0.23, W * 0.105)); if (!f) return c; let y = tall ? H - pad - f.high : head ? H * head + (H * (1 - head) - pad * 0.7 - f.high) / 2 : (H - f.high) / 2; g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = "#fff"; g.font = font(400, f.s, HEAD); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = f.s * 0.12; g.shadowOffsetY = f.s * 0.04; for (const t of f.T) { g.fillText(t, pad, y + f.s * 0.82); y += f.s * 1.02; } g.shadowBlur = f.sub * 0.3; g.shadowOffsetY = 1;
  if (f.S.length) { y += f.s * 0.2; g.globalAlpha = 0.94; g.font = font(600, f.sub, BODY); for (const t of f.S) { g.fillText(t, pad, y + f.sub * 0.9); y += f.sub * 1.28; } g.globalAlpha = 1; } g.shadowColor = "transparent";
  if (f.btn) { y += f.s * 0.42; g.font = font(800, f.sub, BODY); const bw = g.measureText(ad.button).width + f.sub * 2.2; g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.roundRect(pad, y + f.sub * 0.16, bw, f.btn, f.sub * 0.62); g.fill(); g.fillStyle = "#ffd23f"; g.beginPath(); g.roundRect(pad, y, bw, f.btn, f.sub * 0.62); g.fill(); g.fillStyle = "#1a1530"; g.textBaseline = "middle"; g.fillText(ad.button, pad + f.sub * 1.1, y + f.btn * 0.53); }
  return c;
}
