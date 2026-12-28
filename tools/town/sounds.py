# Builds public/town/sfx: Kenney's public domain recordings, plus weather, places, guns and horns made here from scratch.
# python3 sounds.py <folder with the unpacked Kenney packs>
import numpy as np, subprocess, sys, os, glob, math
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/town/sfx"); SR = 44100; os.makedirs(OUT, exist_ok=True)
have = {os.path.basename(p): p for p in glob.glob(SRC + "/**/*.ogg", recursive=True)}
def save(n, a, peak=.9, br="80k"):
    a = np.asarray(a, np.float32); a = a / max(1e-6, np.abs(a).max()) * peak
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", br, f"{OUT}/{n}.mp3"], input=a.astype("<f4").tobytes(), check=True)
def read(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "<f4").copy()
def take(name, out, trim=True):
    a = read(have[name]); 
    if trim: k = np.nonzero(np.abs(a) > .004 * np.abs(a).max())[0]; a = a[k[0]:k[-1] + 1]; n = min(len(a), 300); a[-n:] *= np.linspace(1, 0, n)
    save(out, a)
def group(pat, out, idx): [take(pat % i, f"{out}_{j + 1}") for j, i in enumerate(idx)]
for a, b in (("grass", "grass"), ("concrete", "stone"), ("wood", "wood"), ("snow", "snow"), ("carpet", "soft")): group(f"footstep_{a}_%03d.ogg", f"st_{b}", range(5))
for a, b in (("Metal_heavy", "metalh"), ("Metal_medium", "metalm"), ("Metal_light", "metall"), ("Wood_heavy", "woodh"), ("Wood_medium", "woodm"), ("Wood_light", "woodl"), ("Plank_medium", "plank"), ("Plate_heavy", "plateh"), ("Plate_medium", "platem"), ("Punch_heavy", "punchh"), ("Punch_medium", "punchm"), ("Soft_heavy", "softh"), ("Soft_medium", "softm"), ("Glass_heavy", "glassh"), ("Glass_medium", "glassm"), ("Glass_light", "glassl"), ("Bell_heavy", "bellh"), ("Generic_light", "light"), ("Mining", "mine"), ("Tin_medium", "tin")): group(f"impact{a}_%03d.ogg", b, range(4) if b != "mine" else range(5))
for a, n in (("click", 5), ("select", 8), ("open", 4), ("close", 4), ("confirmation", 4), ("error", 8), ("drop", 4), ("back", 4), ("switch", 7), ("toggle", 4), ("maximize", 9), ("minimize", 9), ("question", 4), ("pluck", 2), ("scroll", 5), ("glass", 6)): group(a + "_%03d.ogg", "ui_" + a, range(1, n + 1))
for a in ("laser1 laser4 laser7 zap1 zap2 zapTwoTone phaserUp3 phaserUp5 phaserDown1 phaserDown3 powerUp2 powerUp5 powerUp7 powerUp8 powerUp11 phaseJump1 phaseJump3 pepSound1 pepSound3 pepSound5 lowDown spaceTrash1 spaceTrash3").split(): take(a + ".ogg", "dg_" + a)
for a in "blaster blaster_repeater jump_a jump_b jump_c land weapon_change enemy_hurt enemy_destroy enemy_attack coin break fall placement-a placement-b placement-c placement-d removal-a removal-b removal-c removal-d skid impact".split(): take(a + ".ogg", "kk_" + a)
PAD = SR // 5
def loop(n, a, peak=.8, br="64k"): save(n, np.concatenate([a[-PAD:], a, a[:PAD]]), peak, br)   # a bed plays from .2 s to .2 s before its end, over and over
for a, b in (("engine", "bed_engine"), ("engine-motorcycle", "bed_bike")): loop(b, read(have[a + ".ogg"])[:8 * SR], .8, "96k")
loop("bed_town", read(have["ambience.ogg"])[:62 * SR], .7, "56k")

rs = np.random.RandomState(9)
def noise(sec, shape): n = int(sec * SR); f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(rs.randn(n)) * shape(np.maximum(f, 1)); a = np.fft.irfft(s, n); return a / np.abs(a).max()
bp = lambda lo, hi, o=2: lambda f: 1 / np.sqrt(1 + (lo / f) ** (2 * o)) / np.sqrt(1 + (f / hi) ** (2 * o))
def slow(sec, hz, lo=0., hi=1.): n = int(sec * SR); k = max(2, int(sec * hz)); s = np.zeros(n // 2 + 1, complex); s[1:k] = (rs.randn(k - 1) + 1j * rs.randn(k - 1)); a = np.fft.irfft(s, n); a = (a - a.min()) / np.ptp(a); return lo + (hi - lo) * a
def lay(buf, a, at):  # wraps round the end, so a loop has no seam
    i = (int(at * SR) + np.arange(len(a))) % len(buf); np.add.at(buf, i, a)
T = lambda s: np.arange(int(s * SR)) / SR
# the sea: swells that rise, break and draw back
S = 18; sea = noise(S, lambda f: bp(40, 420, 1)(f)) * .35
for k in range(4):
    d = 5.2; t = T(d); env = np.clip(t / 1.9, 0, 1) ** 2.2 * np.exp(-np.clip(t - 1.9, 0, 9) * 1.25); w = noise(d, bp(260, 3200 + 900 * rs.rand(), 1)) * env + noise(d, bp(2500, 9000, 1)) * np.clip((t - 1.4) / .8, 0, 1) * np.exp(-np.clip(t - 2.2, 0, 9) * .95) * .4; lay(sea, w * (.8 + .4 * rs.rand()), k * 4.5 + rs.rand() * .7)
loop("bed_sea", sea)
loop("bed_wind", noise(16, bp(90, 520, 1)) * slow(16, .5, .25, 1) + noise(16, bp(500, 1500, 2)) * slow(16, .7, 0, .35) ** 1.5)
loop("bed_gale", noise(12, bp(160, 900, 2)) * slow(12, .8, .3, 1) + noise(12, bp(800, 2400, 3)) * slow(12, 1.1, 0, .7) ** 2)
loop("bed_leaves", noise(14, bp(1800, 7000, 1)) * slow(14, .7, .08, 1) ** 1.6)
b = np.zeros(26 * SR)
def chirp(kind):
    if kind == 0: o = []; f = 3100 + rs.rand() * 900; [o.append(np.sin(2 * np.pi * np.cumsum(f * (1 + .22 * np.sin(np.pi * np.linspace(0, 1, int(.075 * SR)))) / SR)) * np.hanning(int(.075 * SR))) or o.append(np.zeros(int(.045 * SR))) for _ in range(rs.randint(3, 7))]; return np.concatenate(o)
    if kind == 1: t = T(.32); return np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .1, .32], [2300, 3500, 2700]) / SR)) * np.hanning(len(t))
    if kind == 2: t = T(.55); return np.sin(2 * np.pi * np.cumsum((4300 + 420 * np.sin(2 * np.pi * 27 * t)) / SR)) * np.hanning(len(t)) ** .6 * .7
    a, c = T(.16), T(.24); return np.concatenate([np.sin(2 * np.pi * 1900 * a) * np.hanning(len(a)), np.zeros(int(.05 * SR)), np.sin(2 * np.pi * 1540 * c) * np.hanning(len(c))])
for k in range(30): c = chirp(rs.randint(0, 4)); g = .12 + .88 * rs.rand() ** 2; e = np.zeros(int(.5 * SR)); e[::int(.061 * SR)] = .3 ** np.arange(len(e[::int(.061 * SR)])); lay(b, np.convolve(c, e)[:len(c) + len(e)] * g, rs.rand() * 26)
loop("bed_birds", b)
c = np.zeros(12 * SR)
for f, r, g in ((4200, 2.0, 1), (4650, 1.5, .6), (5100, 2.5, .35), (3700, 1.0, .5)):
    t = T(12); on = (np.sin(2 * np.pi * r * t + rs.rand() * 6) > .1).astype(float); on = np.convolve(on, np.ones(900) / 900, "same"); c += g * np.sin(2 * np.pi * f * t) * on * (.5 + .5 * np.sin(2 * np.pi * 38 * t)) ** 2
loop("bed_crickets", c, .5)
def fire(sec, n):
    a = noise(sec, bp(60, 500, 1)) * slow(sec, 1.4, .3, .7) * .5
    for _ in range(n): d = .004 + rs.rand() ** 3 * .03; k = noise(max(d * 3, .02), bp(900 + rs.rand() * 1800, 7000, 1)); lay(a, k * np.exp(-np.arange(len(k)) / SR / d * 1.4) * (.15 + rs.rand() ** 3), rs.rand() * sec)
    return a
loop("bed_fire", fire(10, 170))
def bubbles(sec, n, lo, hi, g=.5):
    a = np.zeros(int(sec * SR))
    for _ in range(n): d = .03 + rs.rand() * .06; t = T(d); f = lo * (hi / lo) ** rs.rand(); lay(a, np.sin(2 * np.pi * np.cumsum(f * (1 + t / d * .45) / SR)) * np.exp(-t / d * 3.5) * np.minimum(1, t * 900) * rs.rand() * g, rs.rand() * sec)
    return a
# soft water: a low lapping wash that comes and goes, with a few round drops well under it
loop("bed_fountain", noise(12, bp(180, 1100, 1)) * (.42 + .3 * np.clip(slow(12, .7), -1, 1)) + noise(12, bp(900, 2200, 1)) * .07 + bubbles(12, 90, 260, 700, .16))
loop("bed_falls", noise(12, bp(70, 3200, 1)) * slow(12, .7, .8, 1) + noise(12, bp(2500, 9000, 1)) * .22)
loop("bed_under", noise(14, bp(40, 210, 2)) * slow(14, .5, .5, 1) + bubbles(14, 46, 260, 900, .35))
def ring(sec, f): return np.round(f * sec) / sec      # a pitch that fits the loop
cv = noise(20, bp(35, 170, 2)) * slow(20, .4, .4, 1) * .8; t = T(20)
for f, g in ((55, .16), (82.4, .1), (110.2, .05)): cv += g * np.sin(2 * np.pi * ring(20, f) * t) * slow(20, .3, .2, 1)
for _ in range(9):
    d = T(.16); f = 700 + rs.rand() * 900; drip = np.sin(2 * np.pi * np.cumsum(f * (1 + d * 3.2) / SR)) * np.exp(-d * 34); at = rs.rand() * 20
    for j in range(5): lay(cv, drip * .34 * .5 ** j, at + j * .19)
loop("bed_cave", cv)
lv = noise(12, bp(24, 150, 2)) * slow(12, .8, .5, 1) + bubbles(12, 60, 60, 190, .8) + fire(12, 40) * .3; loop("bed_lava", lv)
ng = noise(20, bp(50, 260, 2)) * slow(20, .5, .1, .5)
for f in (48.9, 49.4, 73.6, 92.6, 146.9): ng += .16 * np.sin(2 * np.pi * ring(20, f) * t + rs.rand() * 6) * slow(20, .3, 0, 1)
for _ in range(5): d = T(3.4); w = np.sin(2 * np.pi * np.cumsum((340 + rs.rand() * 260 + 30 * np.sin(2 * np.pi * 4.6 * d) - d * 34) / SR)) * np.hanning(len(d)); lay(ng, w * .07, rs.rand() * 20)
loop("bed_other", ng)
cr = np.zeros(12 * SR)
for k in range(46): f0 = 110 + rs.rand() * 190; d = 1.4 + rs.rand() * 1.8; q = T(d); src = np.sign(np.sin(2 * np.pi * np.cumsum(f0 * (1 + .1 * np.sin(2 * np.pi * (3 + rs.rand() * 3) * q + rs.rand() * 6)) / SR))) + rs.randn(len(q)) * .5; F = np.fft.rfft(src); fr = np.fft.rfftfreq(len(src), 1 / SR); F *= np.exp(-((fr - 640) / 210) ** 2) + .7 * np.exp(-((fr - 1150) / 260) ** 2) + .16 * np.exp(-((fr - 2700) / 500) ** 2); lay(cr, np.fft.irfft(F, len(src)) * np.hanning(len(q)) * (.3 + rs.rand()), rs.rand() * 12)
loop("bed_crowd", cr / np.abs(cr).max() + noise(12, bp(900, 5000, 1)) * slow(12, 1.2, .1, .3))
def rain(sec):  # soft and low: a hush that breathes, and drops you can hear one at a time. No bright hiss, that's what grates.
    a = noise(sec, lambda f: bp(140, 900, 1)(f) / np.sqrt(f / 140 + 1)) * slow(sec, .12, .5, 1) * .5 + noise(sec, bp(700, 2300, 2)) * slow(sec, .2, .1, .4) * .16
    for n, lo, hi, g in ((sec * 34, 420, 1500, .1), (sec * 5, 260, 760, .3)):
        for _ in range(int(n)): d = .012 + rs.rand() * .03; t = T(d); f = lo * (hi / lo) ** rs.rand(); lay(a, (np.sin(2 * np.pi * f * t * (1 + t / d * .16)) + .25 * rs.randn(len(t)) * np.exp(-t * 700)) * np.exp(-t / d * 4) * np.minimum(1, t * 700) * (.2 + rs.rand() ** 3) * g, rs.rand() * sec)
    return a
loop("bed_rain", rain(38), .7, "72k")
# one-shots
def crack(sec, lo, hi, decay, o=1): a = noise(sec, bp(lo, hi, o)); return a * np.exp(-np.arange(len(a)) / SR * decay)
def thump(sec, f0, f1, decay): t = T(sec); return np.sin(2 * np.pi * np.cumsum((f1 + (f0 - f1) * np.exp(-t * 34)) / SR)) * np.exp(-t * decay)
def mixd(*l): n = max(len(a) + int(at * SR) for a, g, at in l); o = np.zeros(n); [o.__setitem__(slice(int(at * SR), int(at * SR) + len(a)), o[int(at * SR):int(at * SR) + len(a)] + a * g) for a, g, at in l]; return np.tanh(o * 1.5)
for i in range(3):
    r = lambda a, b: a + rs.rand() * (b - a)
    save(f"gun_scatter_{i+1}", mixd((crack(.05, 900, 12000, 70), 1.2, 0), (crack(.5, 120, r(1700, 2300), 13), 1, .004), (thump(.35, 190, 46, 15), 1.1, 0), (crack(1.1, 90, 800, 4.5), .22, .05)))
    save(f"gun_long_{i+1}", mixd((crack(.03, 2500, 16000, 110), 1.4, 0), (crack(.45, 200, 3800, 16), .9, .002), (thump(.4, 240, 40, 13), .9, 0), (crack(1.9, 80, r(900, 1300), 2.8), .3, .09), (crack(1.2, 120, 700, 4), .16, .42)))
    save(f"gun_mark_{i+1}", mixd((crack(.03, 2200, 15000, 120), 1.2, 0), (crack(.28, 260, r(3600, 4600), 24), .9, .002), (thump(.24, 260, 60, 22), .7, 0), (crack(.9, 120, 1200, 6), .2, .05)))
    save(f"gun_auto_{i+1}", mixd((crack(.02, 2200, 14000, 160), 1.1, 0), (crack(.13, 350, r(4200, 5400), 42), .9, .001), (thump(.12, 230, 80, 40), .6, 0), (crack(.4, 200, 1400, 12), .13, .03)))
    save(f"gun_boom_{i+1}", mixd((thump(.4, r(150, 180), 55, 11), 1.2, 0), (crack(.2, 200, 1500, 26), .8, 0), (crack(.7, 90, 600, 7), .2, .04)))
    save(f"boom_{i+1}", mixd((crack(.06, 500, 9000, 50), .8, 0), (crack(1.7, 30, r(420, 620), 3.1), 1.2, .008), (thump(1.1, 120, 27, 4.4), 1.2, 0), (crack(2.2, 300, 2600, 3.4) * (rs.rand(int(2.2 * SR)) ** 6), .8, .12)), br="96k")
    d = 5.; q = T(d); th = noise(d, bp(26, 190 + 90 * i, 1)) * np.exp(-q * .85) * slow(d, 3, .25, 1); th[:int(.6 * SR)] += crack(.6, 300, 6500, 8)[:int(.6 * SR)] * (.7 if i < 2 else .2); save(f"thunder_{i+1}", th, br="72k")
    save(f"splash_{i+1}", mixd((crack(.7, 350, r(4200, 6200), 8), .8, 0), (thump(.2, 200, 70, 18), .5, 0), (bubbles(.9, 60, 300, 1700, 1) * np.exp(-T(.9) * 3), .9, .08)))
    save(f"swish_{i+1}", (lambda t: noise(.24, bp(r(700, 1000), 5200, 1)) * np.exp(-((t - .09) / .045) ** 2))(T(.24)))
def horn(fs, sec, bright=6, vib=0):
    t = T(sec); a = np.zeros(len(t))
    for f in fs:
        for h in range(1, bright * 2): a += np.sin(2 * np.pi * f * h * t + vib * np.sin(2 * np.pi * 5 * t) * h * .1 + h) / h ** 1.15 * math.exp(-h / bright)
    return a * np.minimum(1, t / .04) * np.minimum(1, (sec - t) / (.09 if sec < 1 else .5))
save("horn_car", horn((392, 494), .55, 6)); save("horn_truck", horn((185, 233, 277), .9, 8)); save("horn_ship", horn((73.4, 110), 3.2, 7)); save("horn_train", horn((311, 370, 466, 554), 1.7, 5)); save("horn_fog", horn((61.7, 92.5), 4.2, 6))
qs = T(2.8); sf = 760 + 360 * np.sin(2 * np.pi * .72 * qs - 1.57); save("siren", np.tanh(sum(np.sin(h * 2 * np.pi * np.cumsum(sf) / SR) / h for h in (1, 2, 3, 5)) * 1.3) * np.minimum(1, qs * 20) * np.minimum(1, (2.8 - qs) * 6))
def throat(f0s, sec, forms, buzz=.25, trem=0, rate=0):  # a voice: a buzzing note through a mouth that's this shape
    q = T(sec); f = np.interp(q, np.linspace(0, sec, len(f0s)), f0s) * (1 + trem * np.sin(2 * np.pi * rate * q)); ph = np.cumsum(f) / SR; src = 2 * (ph % 1) - 1 + rs.randn(len(q)) * buzz; F = np.fft.rfft(src); fr = np.fft.rfftfreq(len(src), 1 / SR); F *= sum(g * np.exp(-((fr - c) / w) ** 2) for c, w, g in forms); return np.fft.irfft(F, len(src)) * np.minimum(1, q * 14) * np.minimum(1, (sec - q) * 7) * (1 - .35 * trem * 10 * (.5 + .5 * np.sin(2 * np.pi * rate * q)))
for i in range(2):
    save(f"moo_{i+1}", throat([118 + i * 9, 142 + i * 8, 136, 104], 1.5 + i * .3, [(300, 120, 1), (680, 160, .55), (2100, 400, .08)], .12))
    save(f"baa_{i+1}", throat([330 + i * 60, 372 + i * 50, 330, 300], .75 + i * .1, [(620, 180, 1), (1500, 300, .8), (2700, 400, .25)], .3, .06, 13))
    save(f"oink_{i+1}", np.concatenate([throat([150, 210 + i * 30, 120], .16, [(500, 200, 1), (1300, 350, .7)], 1.4), np.zeros(int(.07 * SR)), throat([140, 190, 110], .2, [(460, 200, 1), (1200, 350, .7)], 1.5)]))
    save(f"yap_{i+1}", np.concatenate([throat([420 + i * 50, 640 + i * 60, 360], .12, [(800, 260, 1), (1700, 400, .8)], .5), np.zeros(int(.09 * SR)), throat([440, 660, 340], .13, [(800, 260, 1), (1700, 400, .8)], .5)]))
def bell(f, sec): t = T(sec); return sum(g * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d) for k, g, d in ((.5, .5, .7), (1, 1, 1.1), (1.19, .5, 1.6), (1.5, .35, 2), (2, .55, 2.6), (2.74, .3, 3.6), (4.1, .16, 6)))
save("bell", bell(262, 5)); save("chime_a", mixd((bell(784, 1.6), .5, 0), (bell(988, 1.6), .5, .09), (bell(1175, 1.8), .6, .18)))
t8 = 1.6; ch = np.zeros(int(t8 * SR * 2))
for k in range(8): lay(ch, mixd((crack(.16, 130, 1200, 26), 1 if k % 4 == 0 else .55, 0), (thump(.1, 110, 60, 40), .5, 0)), k * .4)
loop("bed_train", ch + noise(t8 * 2, bp(60, 400, 1)) * .3)
print(len(os.listdir(OUT)), "sounds")
