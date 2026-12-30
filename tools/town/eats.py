"""Eating, made from scratch: bites, a gulp and an oven timer. python3 eats.py out_dir"""
import numpy as np, sys, subprocess, os
from scipy.signal import butter, sosfilt
SR = 32000; TAU = 2 * np.pi
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def save(x, k):
    x = x / np.abs(x).max() * .8; p = os.path.join(sys.argv[1], k + '.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', p], input=(x * 32767).astype('<i2').tobytes(), check=True); print(p)
for i in range(3):
    r = np.random.default_rng(40 + i); n = int(SR * .62); t = np.arange(n) / SR; o = np.zeros(n)
    def put(x, s, v): a = int(s * SR); m = min(len(x), n - a); o[a:a + m] += x[:m] * v
    m = int(SR * .16); e = np.arange(m) / SR; soft = band(r.normal(size=m), 180, 1500) * np.exp(-e * 26) * np.minimum(1, e * 160); put(soft, 0, 1.3); put(np.sin(TAU * np.cumsum(150 - 420 * e) / SR) * np.exp(-e * 30), 0, .5)  # teeth go in
    for k in range(3 + i % 2): # and then the chewing
        s = .17 + k * (.115 + r.uniform(-.012, .012)); m = int(SR * .085); e = np.arange(m) / SR; put(band(r.normal(size=m), 300 + r.uniform(0, 200), 2400) * np.sin(np.pi * e / e[-1]) ** 2, s, .42 - k * .06)
        for _ in range(16): q = int(SR * .004); put(band(r.normal(size=q * 4), 1800, 7000) * np.exp(-np.arange(q * 4) / q), s + r.uniform(0, .07), r.uniform(.05, .2))
    save(o, f'eat_{i + 1}')
n = int(SR * .5); t = np.arange(n) / SR; f = 210 * np.exp(-t * 4) + 60 + 240 * np.exp(-((t - .19) / .035) ** 2); w = np.sin(TAU * np.cumsum(f) / SR) * (np.exp(-((t - .07) / .045) ** 2) + 1.2 * np.exp(-((t - .2) / .05) ** 2)); r = np.random.default_rng(9); save(w + band(r.normal(size=n), 150, 900) * np.exp(-((t - .1) / .06) ** 2) * .5, 'eat_gulp')
n = int(SR * 1.7); t = np.arange(n) / SR; save(sum(np.sin(TAU * f * t) * np.exp(-t * d) * a for f, d, a in [(1568, 2.6, 1), (3150, 4.2, .4), (4720, 6.5, .22), (8300, 12, .1)]) * np.minimum(1, t * 900), 'oven_ding')
