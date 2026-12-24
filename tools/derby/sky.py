# Paints the space behind RGB Skyway: nebula, stars, and a few planets. Run: python3 sky.py <game folder>
import sys, numpy as np, brotli
from PIL import Image
OUT = sys.argv[1]; W, H = 2048, 1024; R = np.random.RandomState(11)
u, v = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H); th, ph = (u - .5) * 2 * np.pi, v * np.pi
D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], -1).astype(np.float32)
G = R.rand(32, 32, 32).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + G[(i[..., 0] + a) % 32, (i[..., 1] + b) % 32, (i[..., 2] + c) % 32] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return o
def fbm(p, n=6): return sum(noise(p * 2 ** k + k * 7.3) / 2 ** (k + 1) for k in range(n))
warp = np.stack([fbm(D * 2 + s, 4) for s in (0, 9, 21)], -1); n1, n2, n3 = fbm(D * 2.6 + warp * 2.2), fbm(D * 3.4 + warp * 1.6 + 13), fbm(D * 7 + warp * 3 + 30)
band = np.exp(-((D @ np.array([.35, .86, -.37]) + (n1 - .5) * .5) / .34) ** 2)
col = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
s = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
I = col("#0a0824") * .5 + band[..., None] * (s(.38, .72, n1)[..., None] * col("#7a2cff") * 1.5 + s(.46, .75, n2)[..., None] * col("#ff3f9f") * 1.7 + s(.5, .78, n3)[..., None] * col("#38c8ff") * 1.1) + s(.5, .85, n2)[..., None] * col("#14409a") * .8
I *= (1 - .75 * s(.5, .7, fbm(D * 5 + warp * 2.5 + 50)) * band)[..., None]
# stars: many faint ones, thicker along the band
k = R.rand(H, W); I[k > .9984 - .0016 * band] += (R.rand(*I[k > .9984 - .0016 * band].shape[:1], 1) ** 3 * 5 + .4) * (.75 + .5 * R.rand(*I[k > .9984 - .0016 * band].shape[:1], 3))
for _ in range(70):
    d = R.randn(3); d /= np.linalg.norm(d); a = np.arccos(np.clip(D @ d, -1, 1)); I += (np.exp(-(a / .0032) ** 2) * 16 + np.exp(-a / .012) * .5)[..., None] * (col("#cfe0ff") if R.rand() < .6 else col("#ffd9b0"))
def planet(d, r, lit, a, b, ring=None, bands=9):
    d = np.array(d, float); d /= np.linalg.norm(d); c = D @ d; x = np.cross([0, 1, 0], d); x /= np.linalg.norm(x); y = np.cross(d, x); px, py = D @ x / np.maximum(c, .01) / np.tan(r), D @ y / np.maximum(c, .01) / np.tan(r); q = px ** 2 + py ** 2; ins = (q < 1) & (c > 0); z = np.sqrt(np.clip(1 - q, 0, 1)); L = np.array(lit) / np.linalg.norm(lit)
    lam = np.clip(px * L[0] + py * L[1] + z * L[2], 0, 1); st = .5 + .5 * np.sin(py * bands + 4 * noise(np.stack([px * 1.5 + 5, py * 6 + 5, z + 5], -1))); C = col(a) * st[..., None] + col(b) * (1 - st[..., None]); edge = s(1, .985, q)[..., None]
    glow = np.exp(-np.clip(np.sqrt(q) - 1, 0, 9) * 7) * (c > 0) * (q >= 1); I[:] = I + glow[..., None] * col(a) * .7; I[:] = np.where(ins[..., None], I * (1 - edge) + edge * (C * (lam * 2.6 + .03)[..., None] + (1 - z)[..., None] ** 3 * col(a) * 1.4 * (.2 + lam[..., None])), I)
    if ring: e = np.sqrt(px ** 2 + ((py - px * .25) / .22) ** 2); m = s(1.35, 1.42, e) * s(2.25, 2.15, e) * (.35 + .65 * (.5 + .5 * np.sin(e * 34))) * (c > 0) * np.where((q < 1) & (py > px * .25), 0, 1); I[:] = I * (1 - .8 * m[..., None]) + m[..., None] * col(ring) * 1.5
planet((.55, .3, -1), .2, (-.6, .5, .5), "#ff8a5c", "#8a2f6b", "#ffd7a8"); planet((-1, .42, -.35), .085, (.7, .4, .5), "#5ce0ff", "#1c4fb0", bands=14); planet((-.4, .2, 1), .13, (.6, .5, .3), "#b58cff", "#3b2080", "#a9e8ff"); planet((1, -.25, .5), .3, (-.5, .7, .3), "#3fe0a8", "#0f4a6b", bands=6); planet((-.7, -.5, .6), .16, (.4, .8, .3), "#ff6fb0", "#6b1f6b")
K = float(min(14, np.percentile(I, 99.95))); Image.fromarray(np.clip(np.clip(I / K, 0, 1) ** .25 * 255 + R.rand(H, W, 3) - .5, 0, 255).astype(np.uint8)).save(f"{OUT}/sky_room.webp", quality=84, method=6)
q = I.reshape(128, 8, 256, 8, 3).mean((1, 3)); q = q * 1.6 + np.clip(np.linspace(1, -1, 128), 0, 1)[:, None, None] * col("#b9a8ff") * .5; m = np.maximum(q.max(-1), 1e-6); e = np.ceil(np.log2(m)); rgbe = np.dstack([np.clip(q / 2. ** e[..., None] * 256, 0, 255), e + 128]).astype(np.uint8)
open(f"{OUT}/sky_light.bin.br", "wb").write(brotli.compress(np.float32(K).tobytes() + rgbe[::-1].tobytes(), quality=11)); print(K)
