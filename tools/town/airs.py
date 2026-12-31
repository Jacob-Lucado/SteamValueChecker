"""The sound of each planet, made from scratch: wind, water, insects, metal, ice, stone and things calling a long way off. python3 airs.py out_dir [name...]"""
import numpy as np, sys, subprocess, os
from scipy.signal import butter, sosfilt, fftconvolve, sosfiltfilt
SR, LEN, X = 32000, 44, 4; N = SR * (LEN + X); t = np.arange(N) / SR; TAU = 2 * np.pi
class A:
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.o = np.zeros((2, N)); s.w = np.zeros((2, N))
    def f(s, x, lo=None, hi=None, o=2):
        if lo and hi: q = butter(o, [lo, hi], 'band', fs=SR, output='sos')
        elif lo: q = butter(o, lo, 'high', fs=SR, output='sos')
        else: q = butter(o, hi, 'low', fs=SR, output='sos')
        return sosfilt(q, x)
    def slow(s, sec, lo=0., hi=1.):
        n = int((LEN + X) / sec) + 4; p = s.r.random(n); u = np.arange(N) / N * (n - 3) + 1; i = u.astype(int); k = u - i; k = k * k * (3 - 2 * k); return lo + (hi - lo) * (p[i] * (1 - k) + p[i + 1] * k)
    def noise(s, pink=1.):
        F = np.fft.rfft(s.r.normal(size=N)); f = np.fft.rfftfreq(N, 1 / SR); F[1:] /= f[1:] ** (pink / 2); F[0] = 0; x = np.fft.irfft(F, N); return x / x.std()
    def put(s, x, vol, wet=.0, pan=None):
        if np.ndim(x) == 1: p = 0 if pan is None else pan; x = np.stack([x * np.sqrt((1 - p) / 2), x * np.sqrt((1 + p) / 2)]) * 1.2
        s.o += x * vol; s.w += x * vol * wet
    def wind(s, vol, lo=120, hi=900, gust=5, howl=0., pink=1.2, wet=.1):
        for c in (0, 1):
            x = s.f(s.noise(pink), lo, hi); x /= x.std(); g = s.slow(gust, .12, 1) ** 1.7; out = np.zeros((2, N)); out[c] = x * g * .22; s.put(out, vol, wet)
        for _ in range(int(howl * 4)):
            f0 = s.r.uniform(220, 620); fm = f0 * (1 + s.slow(3, -.18, .22)); ph = np.cumsum(fm) / SR * TAU; e = s.slow(4, 0, 1) ** 4; n = s.f(s.noise(0), None, 14); n /= n.std(); s.put(np.sin(ph + n * .8) * e * .05, vol * howl, .5, s.r.uniform(-.8, .8))
    def at(s, x, when, vol, pan=0., wet=.3):
        i = int(when * SR) % N; m = min(len(x), N - i); b = np.zeros(N); b[i:i + m] = x[:m]
        if m < len(x): b[:len(x) - m] += x[m:]
        s.put(b, vol, wet, pan)
    def many(s, every, fn, vol, wet=.3, spread=.9, near=.25):
        n = int((LEN + X) / every); L = np.zeros((2, N))
        for k in range(n):
            x = fn(); i = int((k + s.r.random()) * every * SR) % N; m = min(len(x), N - i); p = s.r.uniform(-spread, spread); v = near + (1 - near) * s.r.random() ** 2; L[0, i:i + m] += x[:m] * v * np.sqrt((1 - p) / 2); L[1, i:i + m] += x[:m] * v * np.sqrt((1 + p) / 2)
        s.put(L, vol, wet)
    def drone(s, freqs, vol, detune=.004, bright=.35, breath=9, wet=.5):
        for f0 in freqs:
            for c in (-1, 1):
                x = 0; f1 = f0 * (1 + s.r.normal() * detune)
                for h in range(1, 7): x = x + np.sin(TAU * f1 * h * t + s.r.random() * 6 + .6 * np.sin(TAU * s.r.uniform(.03, .13) * t)) * bright ** (h - 1) * s.slow(breath, .3, 1)
                s.put(x * .033, vol, wet, c * s.r.uniform(.3, .8))
    def modal(s, f0, ratios, dec, hit=0., len_=None):
        n = int((len_ or dec * 3.4) * SR); u = np.arange(n) / SR; x = sum(np.sin(TAU * f0 * r * u + s.r.random() * 6) * np.exp(-u / (dec / (1 + i * .45))) / (1 + i * .7) for i, r in enumerate(ratios))
        if hit: x[:400] += s.r.normal(size=400) * np.exp(-np.arange(400) / 90) * hit
        return x * np.minimum(1, u / .002)
    def chirp(s, a, b, d, wob=0., rate=30, harm=.2, noise=0.):
        n = int(d * SR); u = np.arange(n) / n; f = a * (b / a) ** u * (1 + wob * np.sin(TAU * rate * u * d)); ph = np.cumsum(f) / SR * TAU; x = np.sin(ph) + harm * np.sin(2 * ph) + harm * harm * np.sin(3 * ph)
        if noise: x = x * (1 - noise) + s.f(s.r.normal(size=n), a * .5, min(SR * .45, a * 3)) * noise * 2
        return x * np.sin(np.pi * u) ** .7
    def crackle(s, rate, vol, lo=900, hi=9000, wet=.1): x = (s.r.random((2, N)) < rate / SR) * s.r.exponential(1, (2, N)) * s.slow(3, .2, 1); s.put(np.stack([s.f(x[c], lo, hi) for c in (0, 1)]) * 3.2, vol, wet)
    def done(s, path, room=2.2, size=1.):
        n = int(room * 2 * SR); u = np.arange(n) / SR; out = s.o.copy()
        for c in (0, 1): ir = s.r.normal(size=n) * np.exp(-u / (room / 3.2)); ir = s.f(ir, 160, 5200, 1); ir[:int(.012 * size * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); out[c] += fftconvolve(s.w[c], ir)[:N] * .9 + fftconvolve(s.w[1 - c], ir[::-1][::-1])[:N] * .2
        k = X * SR; f = np.sqrt(np.linspace(0, 1, k)); y = out[:, :LEN * SR].copy(); y[:, :k] = y[:, :k] * f + out[:, LEN * SR:LEN * SR + k] * np.sqrt(1 - f * f)
        y = y - y.mean(1, keepdims=True); rms = np.sqrt((y ** 2).mean()); y = np.tanh(y / rms * .085 * 1.15) / 1.15; y = np.concatenate([y, y[:, :SR]], 1); p = (np.clip(y, -1, 1).T * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '64k', path], input=p, check=True)
U = lambda s, a, b: s.r.uniform(a, b)
def pebble(s): # nearly no air: your own radio, dust ticking on the glass, the ground settling
    s.put(s.f(s.noise(1.6), None, 90) * .3, .8, .2); s.drone([48, 72], .8, .003, .2, 11); s.put(s.f(s.noise(0), 2500, 7000) * .012 * s.slow(4, .3, 1), 1); s.many(7, lambda: s.modal(U(s, 1400, 2300), [1, 1.5], .07) * .5, .10, .2); s.many(9, lambda: s.f(s.r.normal(size=SR * 2) * np.exp(-np.arange(SR * 2) / SR * 2.4), 30, 130) * 2, .5, .5); s.crackle(5, .06, 3000)
def cinder(s): # fire under everything, and something big breathing
    s.put(s.f(s.noise(1.8), None, 120) * .7 * s.slow(5, .4, 1), .9, .1); s.wind(.6, 200, 1100, 4, .5); s.crackle(26, .55, 700, 7000); s.many(1.1, lambda: s.chirp(U(s, 60, 110), U(s, 130, 240), U(s, .12, .3)), .20, .1); s.many(15, lambda: s.f(s.r.normal(size=SR * 4), 70, 480) * np.sin(np.linspace(0, np.pi, SR * 4)) ** 2, .30, .7); s.many(19, lambda: s.chirp(U(s, 190, 260), 90, 2.6, .05, 11, .7, .35), .10, 1.)
def glimmer(s): # ice: glassy wind, lakes singing as they crack, bells in the crystals
    s.wind(.7, 500, 3800, 5, .5, .7, .3); s.many(1.3, lambda: s.modal(s.r.choice([1174, 1396, 1568, 1760, 2093, 2349, 2794]), [1, 2.76, 5.4], U(s, .5, 1.5)), .055, .9); s.many(8, lambda: s.chirp(U(s, 1500, 2600), U(s, 90, 160), .8, 0, 1, .3), .11, 1.); s.drone([146.8, 220, 329.6], .35, .003, .15, 10, 1.); s.crackle(2, .3, 2500, 12000, .5)
def spore(s): # wet, breathing, full of small soft things
    s.put(s.f(s.noise(1.5), 70, 340) * (np.sin(TAU * t / 5.5) * .5 + .5) ** 2 * .35, .8, .4); s.many(.28, lambda: s.chirp(U(s, 280, 700), U(s, 700, 1500), U(s, .04, .1)), .07, .6); s.many(2.4, lambda: np.concatenate([s.chirp(U(s, 420, 520), U(s, 640, 720), .11, .1, 40) for _ in range(s.r.integers(2, 6))]), .07, .7); s.many(4, lambda: s.chirp(U(s, 90, 130), U(s, 60, 80), .5, .25, 26, .7), .16, .4); s.drone([110, 164.8, 207.6], .45, .006, .25, 7, .8); s.many(6, lambda: s.f(s.r.normal(size=SR), 1500, 5000) * np.exp(-np.arange(SR) / SR * 5) * .3, .16, .6)
def hush(s): # a town with nobody in it
    s.wind(.55, 140, 620, 7, 1.); s.many(11, lambda: s.chirp(U(s, 260, 340), U(s, 210, 420), U(s, 1.2, 2.2), .06, 9, .8, .15), .05, .8); s.many(9, lambda: s.modal(U(s, 190, 260), [1, 2.1, 3.7, 5.2], .5, 1.), .06, .9); s.drone([55, 58.3], .7, .002, .4, 12, .6); s.many(13, lambda: s.f(s.r.normal(size=SR * 2), 900, 2600) * np.sin(np.linspace(0, np.pi, SR * 2)) ** 3 * .4, .10, .9); s.crackle(3, .14)
def scrap(s): # metal, motors and loose sheets
    s.wind(.55, 160, 900, 4, .4); s.put(sum(np.sin(TAU * f * t + np.sin(TAU * .3 * t)) * a for f, a in [(50, 1), (100, .6), (150, .4), (300, .2), (450, .12)]) * .10 * s.slow(6, .4, 1), .8, .2); s.many(2.6, lambda: s.modal(U(s, 220, 900), [1, 1.51, 2.32, 3.1, 4.6], U(s, .15, .7), 1.6), .085, .7); s.many(7, lambda: s.chirp(U(s, 500, 900), U(s, 350, 1200), U(s, .6, 1.4), .04, 23, .9, .25), .045, .6); s.many(5, lambda: np.tile(s.modal(U(s, 1500, 2100), [1, 1.6], .03, .5, .12), 6), .05, .4); s.crackle(1.5, .7, 2000, 14000, .4)
def sugar(s): # fizz, a music box somewhere, a soft wind
    s.wind(.4, 350, 1800, 6, 0, .8); s.crackle(90, .09, 3500, 14000); p = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5]; k = 0
    for i in range(80):
        k += s.r.choice([.3, .3, .6, .6, 1.2, 2.4])
        if k > LEN + X - 2: break
        s.at(s.modal(s.r.choice(p), [1, 2, 4.1], .9, .2), k, .035, U(s, -.5, .5), 1.)
    s.many(.8, lambda: s.chirp(U(s, 350, 600), U(s, 900, 1500), .08), .05, .4); s.drone([130.8, 196, 261.6, 329.6], .35, .004, .25, 8, .9)
def sol(s): # the inside of a furnace the size of everything
    s.put(s.f(s.noise(2), None, 160) * .9 * s.slow(3, .5, 1), 1., .1); s.put(s.f(s.noise(1), 200, 1400) * .20 * s.slow(2, .2, 1) ** 2, 1., .2); s.drone([36.7, 55, 73.4], .9, .006, .55, 5, .3); s.many(5, lambda: s.f(s.r.normal(size=SR * 5), 90, 900) * np.linspace(0, 1, SR * 5) ** 3 * np.minimum(1, np.linspace(9, 0, SR * 5)), .30, .5); s.crackle(14, .3, 400, 4000)
def quar(s): # a dead city: siren a long way off, flies, a sign swinging
    s.wind(.6, 130, 700, 5, .5); s.many(16, lambda: (lambda u: np.sin(np.cumsum(430 + 210 * np.sin(TAU * u / 5)) / SR * TAU) * np.sin(np.pi * u / 10) ** 1.)(np.arange(SR * 10) / SR), .028, 1.4); s.many(6, lambda: s.chirp(U(s, 170, 210), U(s, 160, 230), U(s, 1, 2.4), .03, 14, 1.) * .8, .022, .1); s.many(6.5, lambda: s.chirp(U(s, 420, 560), U(s, 380, 700), U(s, .5, 1.), .05, 17, .8, .2), .045, .7); s.many(10, lambda: s.f(s.chirp(U(s, 95, 130), U(s, 70, 90), U(s, 1.4, 2.4), .12, 21, .9, .5), 80, 1400), .10, 1.1); s.many(12, lambda: s.modal(U(s, 150, 300), [1, 1.7, 2.9], .4, 2.), .09, 1.); s.drone([46, 69], .5, .003, .3, 10)
def dune(s): # sand moving, the dunes humming, thumps underneath
    s.wind(1.1, 260, 2600, 4, .5, .9); s.put(s.f(s.noise(0), 3500, 11000) * .05 * s.slow(3, .05, 1) ** 2, 1); s.drone([61.7, 92.5], .8, .002, .5, 9, .5); s.many(12, lambda: np.concatenate([s.f(s.r.normal(size=SR // 2) * np.exp(-np.arange(SR // 2) / SR * 9), 25, 90) * 3 for _ in range(4)]), .22, .5); s.many(14, lambda: s.chirp(U(s, 900, 1200), U(s, 600, 700), 1.1, .03, 8, .3), .022, 1.2)
def deep(s): # open water, gulls, and a long way down somebody singing
    for c in (0, 1): z = np.zeros((2, N)); w = (np.sin(TAU * t / 8 + c * 1.6) * .5 + .5) ** 1.6; z[c] = s.f(s.noise(1), 200, 2600) * .18 * (w * .8 + .2) + s.f(s.noise(.3), 2500, 9000) * .05 * np.roll(w, SR) ** 3; s.put(z, 1., .1)
    s.many(6, lambda: np.concatenate([s.chirp(U(s, 1300, 1500), U(s, 800, 950), .28, .04, 25, .6) for _ in range(s.r.integers(2, 5))]), .04, .5); s.many(11, lambda: s.chirp(U(s, 130, 230), U(s, 70, 330), U(s, 2.5, 4), .03, 5, .5), .13, 1.4); s.many(3.5, lambda: s.modal(U(s, 700, 780), [1, 2.4, 3.3], 1.), .012, .8); s.wind(.35, 200, 1000, 6)
def titan(s): # a city under attack: far footsteps, alarms, jets, glass
    s.wind(.5, 110, 700, 5, .3); s.many(3.6, lambda: s.f(s.r.normal(size=SR * 2) * np.exp(-np.arange(SR * 2) / SR * 3), 22, 95) * 4, .30, .9); s.many(9, lambda: (lambda u: np.sign(np.sin(np.cumsum(np.where(u % .8 < .4, 620, 480)) / SR * TAU)) * np.sin(np.pi * u / 5))(np.arange(SR * 5) / SR) * .3, .035, 1.3); s.many(13, lambda: s.f(s.r.normal(size=SR * 6), 180, 1700) * np.exp(-((np.linspace(-3, 3, SR * 6)) ** 2)), .20, .8); s.many(6, lambda: sum(np.pad(s.modal(U(s, 2000, 5200), [1, 1.7], .1), (int(U(s, 0, 9000)), 30000))[:28000] for _ in range(14)) * .3, .035, .9); s.many(12, lambda: s.f(s.chirp(U(s, 120, 150), 55, 2.8, .08, 15, .9, .4), 40, 900), .20, 1.3); s.drone([41, 61.7], .5)
def port(s): # a busy landing city: engines, chimes, music through a wall
    s.put(s.f(s.noise(1.4), 90, 700) * .20, .7, .3)
    s.many(6, lambda: s.f(s.r.normal(size=SR * 5), 90, 1100) * np.exp(-((np.linspace(-2.4, 2.4, SR * 5)) ** 2)), .20, .6); s.many(8, lambda: np.concatenate([s.modal(f, [1, 2, 3.01], .5, 0, .34) for f in ([659, 523, 784] if s.r.random() < .5 else [880, 1108])]), .035, 1.1); b = 60 / 112
    beat = np.zeros(N)
    for i in range(int((LEN + X) / b)): j = int(i * b * SR); m = min(6000, N - j); beat[j:j + m] += np.sin(TAU * 52 * np.arange(m) / SR) * np.exp(-np.arange(m) / 1700); f = [55, 55, 65.4, 49][i // 4 % 4]; m = min(int(b * .8 * SR), N - j); beat[j:j + m] += np.sign(np.sin(TAU * f * np.arange(m) / SR)) * .22 * np.exp(-np.arange(m) / 7000)
    s.put(s.f(beat, None, 260) * .22, .55, .5, .4); s.many(1.7, lambda: s.f(s.chirp(U(s, 160, 290), U(s, 140, 300), U(s, .15, .5), .08, 6, 1.), 250, 1500), .035, 1.); s.many(7, lambda: s.chirp(U(s, 900, 1500), U(s, 1500, 2500), .1, 0, 1), .025, .7); s.drone([98, 147], .25)
def saur(s): # jungle: insects, frogs, big throats
    for f0 in (3900, 4700, 5600): s.put(np.sin(TAU * f0 * t + 3 * np.sin(TAU * 31 * t)) * (np.sin(TAU * U(s, 11, 17) * t) > .1) * s.slow(4, 0, 1) ** 2 * .012, .8, .3, U(s, -.8, .8))
    s.wind(.35, 400, 3000, 6, 0, .7); s.many(1.6, lambda: np.concatenate([s.chirp(U(s, 1500, 2600), U(s, 1100, 3300), U(s, .07, .2), .06, 30, .3) for _ in range(s.r.integers(1, 5))]), .05, .7); s.many(1.9, lambda: np.concatenate([s.chirp(U(s, 170, 220), 150, .12, .5, 70, .8) for _ in range(2)]), .07, .4); s.many(10, lambda: s.f(s.chirp(U(s, 150, 190), U(s, 60, 85), U(s, 1.8, 3), .09, 19, .9, .4), 50, 1500), .16, 1.3); s.many(9, lambda: s.f(s.r.normal(size=SR) * np.exp(-np.arange(SR) / SR * 5), 28, 110) * 3, .22, .6); s.many(1.1, lambda: s.chirp(U(s, 700, 1100), U(s, 1300, 1800), .05), .04, .5)
def aerie(s): # high up: big wind, ropes, chimes, eagles
    s.wind(1.2, 180, 1900, 4, 1., 1., .2); s.many(1.4, lambda: s.modal(s.r.choice([587.3, 659.3, 784, 880, 987.8, 1174.7]), [1, 2.76, 5.4], U(s, 1, 2.2)), .034, 1.); s.many(11, lambda: np.concatenate([s.chirp(U(s, 2300, 2700), U(s, 1500, 1800), .5, .02, 22, .5) for _ in range(2)]), .035, 1.4); s.many(6, lambda: s.chirp(U(s, 170, 240), U(s, 150, 260), U(s, .6, 1.3), .05, 27, .9, .3), .05, .4); s.many(3.2, lambda: s.f(s.r.normal(size=SR // 3) * np.sin(np.linspace(0, np.pi, SR // 3)), 300, 2200) * .5, .08, .3)
def iron(s): # hammers, furnaces, chains, steam
    s.put(s.f(s.noise(1.7), None, 170) * .5, .8, .3); b = .92
    for i in range(int((LEN + X) / b)):
        if i % 8 not in (3, 7): s.at(s.modal(U(s, 92, 98), [1, 2.7, 4.1, 5.9], .3, 2.4), i * b, .10 if i % 4 else .16, -.35, .9)
    s.many(3, lambda: s.modal(U(s, 500, 1300), [1, 1.48, 2.2, 3.3], U(s, .2, .6), 1.4), .06, 1.); s.many(6, lambda: s.f(s.r.normal(size=int(SR * 1.6)), 1800, 9000) * np.exp(-np.arange(int(SR * 1.6)) / SR * 2.2), .07, .5); s.many(5, lambda: np.concatenate([s.modal(U(s, 1600, 2600), [1, 1.4], .04, .8, .09) for _ in range(9)]), .045, .5); s.crackle(12, .3, 600, 6000); s.wind(.3, 130, 700, 5); s.many(18, lambda: s.f(sum(np.sign(np.sin(TAU * f * np.arange(SR * 3) / SR)) for f in (110, 138.6)) * np.sin(np.linspace(0, np.pi, SR * 3)) ** .5, 60, 700), .05, 1.4)
def first(s): # a choir nobody's in
    for f in (110, 164.8, 220, 246.9, 329.6, 440):
        for c in (-1, 1):
            v = np.cumsum(f * (1 + .006 * np.sin(TAU * U(s, 4.4, 5.6) * t)) * (1 + s.r.normal() * .002)) / SR * TAU; x = s.f(sum(np.sin(v * h) / h for h in range(1, 9)), 300, 1200) * s.slow(7, 0, 1) ** 2; s.put(x * .06, .8, 1.4, c * U(s, .2, .9))
    s.many(5, lambda: s.modal(s.r.choice([440, 493.9, 659.3, 880]), [1, 2, 3, 4.2], 2.6), .04, 1.5); s.wind(.35, 300, 1500, 8, .4); s.many(14, lambda: np.concatenate([s.f(s.r.normal(size=SR) * np.exp(-np.arange(SR) / SR * 4), 26, 80) * 3] * 2), .14, .9)
# ----- the kinds of world nobody's been to yet -----
def meadow(s): s.wind(.55, 350, 2600, 5, 0, .8); s.many(1.1, lambda: np.concatenate([s.chirp(U(s, 2100, 3400), U(s, 1800, 3900), U(s, .06, .16), .05, 28, .15) for _ in range(s.r.integers(2, 7))]), .05, .6); s.put(np.sin(TAU * 4300 * t) * (np.sin(TAU * 13 * t) > 0) * s.slow(5, 0, 1) ** 2 * .012, .8, .2, .5); s.many(7, lambda: s.chirp(U(s, 520, 600), U(s, 430, 480), .5, .02, 8, .2), .045, 1.); s.drone([196, 293.7], .12)
def dunes(s): dune(s); s.many(5, lambda: np.concatenate([s.chirp(U(s, 3200, 3900), U(s, 2900, 3300), .05) for _ in range(5)]), .02, .4)
def frost(s): glimmer(s); s.wind(.9, 180, 1200, 4, .9)
def scorch(s): cinder(s)
def mire(s): s.put(s.f(s.noise(1.4), 90, 500) * .16, .8, .2); s.many(.35, lambda: s.chirp(U(s, 90, 260), U(s, 260, 620), U(s, .06, .2)), .12, .3); s.many(1.2, lambda: np.concatenate([s.chirp(U(s, 130, 180), 120, .16, .5, 60, .9) for _ in range(s.r.integers(1, 4))]), .09, .5); s.many(8, lambda: s.f(s.r.normal(size=SR * 2), 2500, 8000) * np.sin(np.linspace(0, np.pi, SR * 2)) ** 2, .05, .4); s.put(np.sin(TAU * 5200 * t + 2 * np.sin(TAU * 60 * t)) * s.slow(3, 0, 1) ** 3 * .012, .8, .2, -.5); s.drone([65, 69], .5)
def prism(s): s.many(.6, lambda: s.modal(s.r.choice([880, 1108.7, 1318.5, 1661, 2217.5]), [1, 2.76, 5.4], U(s, .8, 2.6)), .034, 1.2); s.drone([220, 277.2, 329.6, 440], .5, .002, .12, 9, 1.2); s.wind(.35, 700, 5000, 6, 0, .5, .5); s.many(9, lambda: s.modal(U(s, 80, 100), [1, 2.76, 5.4, 8.9], 3.), .14, 1.2)
def husk(s): s.wind(1., 110, 800, 6, 1.2); s.drone([52, 77.8], .6, .003, .4, 12); s.many(9, lambda: s.modal(U(s, 120, 260), [1, 1.6, 2.7], .6, 2.), .09, 1.3); s.many(13, lambda: s.f(s.r.normal(size=SR * 3) * np.sin(np.linspace(0, np.pi, SR * 3)) ** 2, 300, 900), .09, 1.2); s.crackle(4, .2)
def myco(s): spore(s); s.drone([87.3, 130.8, 155.6], .4, .008, .3, 6, .9)
def atoll(s): deep(s)
def odd(s): s.drone([97, 131, 149.5, 211], .7, .01, .5, 3, .9); s.many(2.2, lambda: s.modal(U(s, 300, 1600), [1, 1.41, 2.24], 1.2)[::-1], .06, 1.); s.many(4, lambda: s.chirp(U(s, 200, 2000), U(s, 200, 2000), U(s, .4, 1.8), .2, 7), .05, 1.); s.put(s.f(s.noise(.6), 300, 3000) * (np.sin(TAU * t / 2.2) > .6) * .10, .8, .8)
def crumb(s): # a quiet street: birds, a mower two gardens over, wind chimes, somebody's radio
    s.wind(.35, 350, 2200, 6, .1, .7); s.many(1.6, lambda: np.concatenate([s.chirp(U(s, 2300, 3600), U(s, 2000, 4000), U(s, .05, .11), .05, 9, .4) for _ in range(s.r.integers(2, 6))]), .045, .8); s.many(7, lambda: s.modal(s.r.choice([1046.5, 1174.7, 1318.5, 1568, 1760]), [1, 2.76, 5.4], 1.6), .022, 1.1); s.put(s.f(s.noise(1), 90, 420) * .06 * (1 + .5 * np.sin(TAU * 27 * t)) * s.slow(9, 0, 1), .5, .5); s.drone([196, 246.9, 293.7], .12, .003, .15, 7, .9)
def drip(s, lo=900, hi=2100): return s.chirp(U(s, lo, hi), U(s, lo * .5, lo * .8), U(s, .05, .1), 0, 1, .35)
def groan(s, a, b, sec): return s.f(s.r.normal(size=int(SR * sec)), a, b) * np.sin(np.linspace(0, np.pi, int(SR * sec))) ** 2
def cellar(s): # under the keep: water finding its way down, torches, a chain somewhere, a heavy door a long way off
    s.put(s.f(s.noise(1.8), None, 85) * .32 * s.slow(9, .5, 1), .8, .5); s.drone([49, 73.5], .6, .004, .25, 12, .9); s.many(1.7, lambda: drip(s), .16, 1.5, .9, .3); s.crackle(9, .22, 600, 5200, .4); s.put(s.f(s.noise(.8), 300, 1500) * .035 * s.slow(.5, .3, 1), .8, .3)
    s.many(12, lambda: np.concatenate([s.modal(U(s, 900, 1900), [1, 1.51, 2.37, 3.6], .16, .2, .13) for _ in range(s.r.integers(3, 8))]), .07, 1.5); s.many(21, lambda: s.modal(U(s, 52, 70), [1, 1.6, 2.4, 3.9], 1.3, 1.4), .34, 1.6); s.many(17, lambda: groan(s, 90, 330, 3.4), .12, 1.5)
def roots(s): # something's growing down here: wood creaking, damp earth, little soft clicks, a slow green breath
    s.put(s.f(s.noise(1.5), 60, 300) * (np.sin(TAU * t / 7.33) * .5 + .5) ** 2 * .3, .8, .5); s.drone([65.4, 98, 130.8], .45, .006, .22, 9, 1.); s.many(1.1, lambda: drip(s, 600, 1500), .10, 1.3); s.many(.33, lambda: s.modal(U(s, 700, 2600), [1, 2.3], .02, .3), .05, .7)
    s.many(5.5, lambda: s.f(np.sign(np.sin(np.cumsum(np.linspace(U(s, 16, 26), U(s, 34, 60), int(SR * 1.7))) / SR * TAU)) * s.r.uniform(.5, 1, int(SR * 1.7)), 180, 1500) * np.sin(np.linspace(0, np.pi, int(SR * 1.7))) ** .8, .10, 1.2); s.many(9, lambda: s.chirp(U(s, 380, 520), U(s, 300, 360), 1.3, .03, 6, .3, .2), .05, 1.4)
def kilns(s): # fire in the walls, iron being hit two rooms over, steam letting go
    s.put(s.f(s.noise(1.7), 35, 190) * .85 * s.slow(4, .55, 1), .9, .3); s.put(s.f(s.noise(1), 240, 1300) * .10 * s.slow(1.2, .4, 1), .8, .3); s.crackle(24, .42, 700, 7000, .3); s.drone([55, 82.4], .4, .003, .4, 8, .7)
    s.many(4.4, lambda: np.concatenate([s.modal(U(s, 410, 470), [1, 2.76, 5.4, 8.9], .34, 1.2, .55) for _ in range(s.r.integers(1, 4))]), .13, 1.6); s.many(11, lambda: s.f(s.r.normal(size=int(SR * 1.8)), 2200, 9000) * np.exp(-np.linspace(0, 4.5, int(SR * 1.8))) * np.minimum(1, np.linspace(0, 30, int(SR * 1.8))), .14, .9); s.many(16, lambda: groan(s, 60, 200, 2.6), .22, 1.3)
def abyss(s): # the deep dark: a chord nobody's playing, whispers that stop when you listen, something large turning over
    s.put(s.f(s.noise(2), None, 60) * .5 * s.slow(11, .4, 1), .9, .4); s.drone([41.2, 61.7, 65.4, 97], .75, .006, .4, 13, 1.4); s.many(3.1, lambda: s.f(s.r.normal(size=int(SR * 1.5)), 1100, 4200) * (np.sin(np.linspace(0, np.pi, int(SR * 1.5))) ** 2) * (.4 + .6 * np.abs(np.sin(np.linspace(0, U(s, 18, 34), int(SR * 1.5))))), .07, 1.6)
    s.many(14, lambda: groan(s, 34, 130, 4.6), .5, 1.6); s.many(4, lambda: drip(s, 500, 1100), .11, 1.9); s.many(10, lambda: s.modal(s.r.choice([311.1, 369.9, 466.2, 554.4]), [1, 2.01, 2.99], 3.2)[::-1], .045, 1.6)
ALL = [pebble, cinder, glimmer, spore, hush, scrap, sugar, sol, quar, dune, deep, titan, port, saur, aerie, iron, first, meadow, dunes, frost, scorch, mire, prism, husk, myco, atoll, odd, crumb, cellar, roots, kilns, abyss]
if __name__ == '__main__':
    out, want = sys.argv[1], sys.argv[2:]
    for i, fn in enumerate(ALL):
        k = fn.__name__
        if want and k not in want or k in ('scorch', 'atoll'): continue
        a = A(900 + i); fn(a); a.done(os.path.join(out, f'air_{k}.mp3')); print(k, round(os.path.getsize(os.path.join(out, f'air_{k}.mp3')) / 1024), 'KB', flush=True)
