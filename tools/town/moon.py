"""Bakes the face of the moon: seas, highlands, a few thousand craters and the rays round the young ones. Writes public/town/sky/moon.webp (brightness in R, slope in G and B)."""
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
R = np.random.default_rng(41); N = 1024; S = 2
y, x = np.mgrid[0:N*S, 0:N*S].astype(np.float32); x = (x / (N*S-1) * 2 - 1) * 1.02; y = (1 - y / (N*S-1) * 2) * 1.02
r2 = x*x + y*y; z = np.sqrt(np.clip(1 - r2, 0, 1)); P = np.stack([x, y, z], -1)
def noise(f, seed, oct=6, gain=.52):
    g = np.random.default_rng(seed); out = np.zeros_like(x); a = 1.; tot = 0
    for o in range(oct):
        n = int(f * 2**o) + 3; L = g.random((n, n, n)).astype(np.float32); q = np.clip(P * .5 + .5, 0, 1) * (n - 1.001); i = q.astype(int); t = q - i; t = t*t*(3-2*t); v = 0
        for c in range(8):
            d = [(c >> k) & 1 for k in range(3)]; w = 1
            for k in range(3): w = w * (t[..., k] if d[k] else 1 - t[..., k])
            v = v + L[i[..., 0]+d[0], i[..., 1]+d[1], i[..., 2]+d[2]] * w
        out += a * v; tot += a; a *= gain
    return out / tot
warp = noise(4, 3) - .5; fine = noise(40, 5, 5, .6) - .5; big = noise(5, 9) - .5
sea = np.zeros_like(x)
for lon, lat, rad, k in [(-24, 33, 20, 1), (17, 28, 12, 1), (31, 8, 14, 1), (51, -6, 12, .95), (59, 17, 7.5, 1), (35, -15, 7, .85), (-55, 18, 25, .85), (-38, -24, 7, .95), (-16, -21, 13, .7), (-52, -8, 15, .72), (3, 3, 6, .45), (-8, 57, 9, .5), (22, 57, 7, .35)]:
    a, b = np.radians(lon), np.radians(lat); c = np.array([np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]); ang = np.degrees(np.arccos(np.clip(P @ c.astype(np.float32), -1, 1)))
    sea = np.maximum(sea, k * (1 / (1 + np.exp((ang - rad + warp * 34 + big * 16) / 1.5))))
H = noise(16, 21, 6, .6) * .010 * (1 - sea * .8) + noise(60, 22, 4) * .0018; A = .80 + big * .22 + fine * .16; A = A * (1 - sea) + sea * (.40 + big * .16 + fine * .07)
px = N * S / 2 / 1.02
def crater(c, rad, fresh, ray=0):
    global H, A
    reach = rad * (2.6 if not ray else ray); cx, cy = (c[0] / 1.02 + 1) / 2 * (N*S-1), (1 - c[1] / 1.02) / 2 * (N*S-1); w = int(reach * px) + 2; x0, x1, y0, y1 = max(0, int(cx-w)), min(N*S, int(cx+w)), max(0, int(cy-w)), min(N*S, int(cy+w))
    if x1 <= x0 or y1 <= y0: return
    s = np.s_[y0:y1, x0:x1]; p = P[s]; d = np.arccos(np.clip(p @ c, -1, 1)) / rad; d = d * (1 + (fine[s]) * .22)
    depth = rad * (.16 if rad < .03 else .09) * fresh; bowl = np.where(d < 1, (d**(2 if rad < .02 else 3.4) - 1) * depth, 0); rim = np.exp(-((d - 1) / (.16 if True else .2))**2) * depth * .55 + np.where(d > 1, np.exp(-(d - 1) * 2.6) * depth * .18, 0)
    peak = np.exp(-(d / .17)**2) * depth * .55 if rad > .022 else 0; H[s] += bowl + rim + peak; A[s] += (np.exp(-((d - 1) / .22)**2) * .07 + np.where(d < 1, .05, 0)) * fresh * (.6 if rad > .02 else 1)
    if ray:
        e = np.cross([0, 1, 0], c); e /= np.linalg.norm(e); f = np.cross(c, e); an = np.arctan2(p @ f, p @ e); g = np.random.default_rng(int(rad * 1e5)); v = np.zeros_like(d)
        for _ in range(46):
            q, l, th = g.random() * 6.283, g.random()**1.6 * ray * .95 + 2, .012 + g.random() * .03; o = np.abs((an - q + np.pi) % 6.283 - np.pi); v += np.exp(-(o / th)**2) * np.clip(1 - d / l, 0, 1) ** 1.1 * (.45 + g.random() * .55)
        A[s] += np.clip(v, 0, 1.1) * .22 * (d > 1) * (1 + fine[s] * 3) + np.exp(-np.clip(d - 1, 0, 99) * .8) * .16
def at(lon, lat): a, b = np.radians(lon), np.radians(lat); return np.array([np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)], np.float32)
sizes = np.sort(.0032 * (1 - R.random(7000)) ** (-1 / 1.75))[::-1]
for q in np.clip(sizes, 0, .075):
    v = R.normal(size=3); v /= np.linalg.norm(v); v[2] = abs(v[2])
    if v[2] < .05: continue
    i, j = int((1 - v[1] / 1.02) / 2 * (N*S-1)), int((v[0] / 1.02 + 1) / 2 * (N*S-1))
    if sea[i, j] > .4 and (R.random() < .82 or q > .022): continue
    crater(v.astype(np.float32), q, .35 + R.random() * .65)
for lon, lat, q, ray in [(-11, -43, .028, 30), (-20, 10, .031, 11), (-38, 8, .012, 13), (-47, 24, .014, 12), (61, -9, .03, 5), (-3, -9, .05, 0), (-14, -58, .066, 0), (26, -11, .032, 0), (39, 32, .02, 0), (-9, 51, .03, 0), (47, 47, .024, 8), (-65, -40, .02, 9)]: crater(at(lon, lat), q, 1.15, ray)
gx = np.gradient(H, axis=1) * px; gy = -np.gradient(H, axis=0) * px; down = lambda a: a.reshape(N, S, N, S).mean((1, 3)); enc = lambda a: np.clip(down(a) * .9 + .5, 0, 1)
A = np.clip(down(A), 0, 1.1) / 1.1; Image.fromarray((np.stack([A, enc(gx), enc(gy)], -1) * 255).round().astype(np.uint8)).save(sys.argv[1], quality=90, method=6)
