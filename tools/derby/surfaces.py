# The ground in each world: colour, bumps and shine for the track down the middle and for the sides.
# Run: python3 surfaces.py <folder with the scanned materials> <out folder>
import sys, math, numpy as np, cairocffi as cairo
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
SRC, OUT = sys.argv[1:3]; rs = np.random.RandomState(7)
def img(n, w, h=None): return np.asarray(Image.open(f"{SRC}/{n}.jpg").convert("RGB").resize((w, h or w), Image.LANCZOS), np.float32) / 255
def draw(w, h, fn, bg=(0, 0, 0)):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, w, h); c = cairo.Context(s); c.set_source_rgb(*bg); c.paint(); 
    for dy in (-h, 0, h):
        for dx in (-w, 0, w): c.save(); c.translate(dx, dy); fn(c); c.restore()
    a = np.frombuffer(bytes(s.get_data()), np.uint8).reshape(h, w, 4)[..., 2::-1]; return a.astype(np.float32) / 255
def hexc(c): return tuple(int(c[i:i+2], 16) / 255 for i in (1, 3, 5))
def noise(w, h, sig, seed=0):
    a = gaussian_filter(np.random.RandomState(seed).randn(h, w), sig, mode="wrap"); return (a - a.min()) / (a.max() - a.min())
def normal(ht, k):
    gx = (np.roll(ht, -1, 1) - np.roll(ht, 1, 1)) * k; gy = (np.roll(ht, -1, 0) - np.roll(ht, 1, 0)) * k; n = np.stack([-gx, gy, np.ones_like(ht)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def mixn(a, b): a = a * 2 - 1; b = b * 2 - 1; n = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def save(n, col, nor, rough, glow=None):
    """colour (with glow in its own picture), and one picture holding the bumps (red, green) and the shine (blue)"""
    I = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); I(col).save(f"{OUT}/{n}_c.webp", quality=84, method=6); I(np.dstack([nor[..., 0], nor[..., 1], rough])).save(f"{OUT}/{n}_n.webp", quality=88, method=6)
    if glow is not None: I(glow).save(f"{OUT}/{n}_g.webp", quality=80, method=6)
g3 = lambda a: a[..., None]

# the desk: polished oak, and a desk mat with contour lines printed on it
c = img("oak_veneer_01_Diffuse", 1024); r = img("oak_veneer_01_Rough", 1024)[..., 0]; n = img("oak_veneer_01_nor_gl", 1024); c = c.mean((0, 1)) * np.clip(1 + (c / c.mean((0, 1)) - 1) * 2.1, .25, 1.6); c = np.clip(c ** 1.05 * np.array([1.12, .95, .76]), 0, 1); save("desk_side", c, n, .2 + r * .32)
W, H = 1024, 2048; h = noise(W, H, 70, 3) * .65 + noise(W, H, 170, 4) * .5; h = (h - h.min()) / (h.max() - h.min()); gm = np.hypot(np.gradient(h)[0], np.gradient(h)[1]) + 1e-5; q = h * 17; d = np.abs(q - np.round(q)) / 17 / gm; line = np.clip(1.7 - d, 0, 1); maj = (np.round(q) % 4 == 0); fab = img("fabric_pattern_07_nor_gl", 512); fab = np.tile(fab, (4, 2, 1)); t = h
A, B_, C_ = map(np.array, (hexc("#7a3cf0"), hexc("#ff3f8f"), hexc("#ff9a3c"))); ramp = np.where(g3(t) < .5, A + (B_ - A) * g3(t) * 2, B_ + (C_ - B_) * (g3(t) - .5) * 2); base = np.array([.032, .026, .06]) + g3(t) * np.array([.05, .012, .06]); col = base + ramp * g3(line * np.where(maj, .95, .4)); 
weave = img("fabric_pattern_07_Rough", 512)[..., 0]; weave = np.tile(weave, (4, 2)); col *= g3(.8 + .4 * weave); save("desk_lane", col, fab, .72 + .22 * weave - line * .12)

# the arcade: the loudest carpet there is, between dark glossy tiles
P = ["#ff2f92", "#22d8ff", "#ffc531", "#8a4dff", "#35e08a", "#ff6a2f"]; L = []
for i in range(4000):
    x, y, s = rs.rand() * 1024, rs.rand() * 1024, 58 - 40 * min(1, i / 900) + rs.rand() * 10
    if all((min(abs(x - a), 1024 - abs(x - a)) ** 2 + min(abs(y - b), 1024 - abs(y - b)) ** 2) ** .5 > (s + q) * 1.06 for a, b, q in L): L.append((x, y, s))
def pat(c):
    for i, (x, y, s) in enumerate(L):
        c.save(); c.translate(x, y); c.rotate(i * 2.4); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_source_rgb(*hexc(P[i % 6])); c.set_line_width(s * .2); k = i % 7
        if k == 0: c.arc(0, 0, s * .62, 0, 6.3); c.stroke(); c.set_source_rgb(*hexc(P[(i + 2) % 6])); c.arc(0, 0, s * .22, 0, 6.3); c.fill()
        elif k == 1: [c.line_to(s * .72 * math.cos(a), s * .72 * math.sin(a)) for a in (0, 2.09, 4.19)]; c.close_path(); c.stroke()
        elif k == 2: [c.line_to(-s * .85 + j * s * .34, s * .3 * (-1) ** j) for j in range(6)]; c.stroke()
        elif k == 3: [c.line_to(s * (.82 if j % 2 == 0 else .36) * math.cos(j * .628), s * (.82 if j % 2 == 0 else .36) * math.sin(j * .628)) for j in range(10)]; c.close_path(); c.fill()
        elif k == 4: c.move_to(-s * .8, 0); c.curve_to(-s * .3, -s * 1.1, s * .3, s * 1.1, s * .8, 0); c.stroke()
        elif k == 5: c.rectangle(-s * .5, -s * .5, s, s); c.stroke(); c.rectangle(-s * .16, -s * .16, s * .32, s * .32); c.fill()
        else: c.set_line_width(s * .28); c.move_to(-s * .5, 0); c.line_to(s * .5, 0); c.move_to(0, -s * .5); c.line_to(0, s * .5); c.stroke()
        c.restore()
c = draw(1024, 1024, pat, hexc("#1a0f45")); tuft = noise(1024, 1024, 1.3, 2); big = noise(1024, 1024, 60, 5); c = c * g3(.62 + .55 * tuft) * g3(.85 + .25 * big); lum = c.max(-1); save("floor_lane", c, mixn(normal(tuft, 2.6), normal(gaussian_filter(lum, 2, mode="wrap"), 1.6)), .86 + .1 * tuft, c * g3(np.clip(lum * 1.5 - .4, 0, 1)) * .8)
x, y = np.meshgrid(np.arange(1024), np.arange(1024)); e = np.minimum(np.minimum(x % 256, 255 - x % 256), np.minimum(y % 256, 255 - y % 256)); gr = np.clip(e / 5, 0, 1); tone = ((x // 256 + y // 256) % 2)[..., None]; c = np.where(tone, np.array([.05, .03, .11]), np.array([.105, .05, .19])) * g3(.55 + .45 * gr) * g3(.9 + .3 * big); save("floor_side", c, normal(gaussian_filter(gr, 1.2, mode="wrap"), 2.4), .16 + .5 * (1 - gr) + .12 * noise(1024, 1024, 9, 8))

# the fridge: a sheet of ice with cracks in it, and frost up the sides
cr = np.zeros((1024, 1024)); 
def cracks(c):
    r = np.random.RandomState(12); c.set_source_rgb(1, 1, 1); c.set_line_cap(cairo.LINE_CAP_ROUND)
    def go(x, y, a, l, w, d):
        c.set_line_width(w); c.move_to(x, y)
        for _ in range(int(l / 22)): a += r.randn() * .3; x += 22 * math.cos(a); y += 22 * math.sin(a); c.line_to(x, y)
        c.stroke()
        if d: [go(x, y, a + r.choice([-1, 1]) * (.5 + r.rand() * .7), l * .6, w * .62, d - 1) for _ in range(2)]
    for i in range(11): go(r.rand() * 1024, r.rand() * 1024, r.rand() * 6.3, 190 + r.rand() * 160, 4.2, 3)
cr = draw(1024, 1024, cracks)[..., 0]; soft = gaussian_filter(cr, 7, mode="wrap"); cl = noise(1024, 1024, 46, 9); fr = np.clip(noise(1024, 1024, 26, 10) * 2.2 - 1.0, 0, 1) * (.6 + .4 * noise(1024, 1024, 1.2, 11)); bub = np.clip(noise(1024, 1024, 1.8, 13) * 6 - 4.4, 0, 1)
c = np.array([.2, .68, .92]) * g3(.72 + .5 * cl) + g3(cr) * np.array([.5, .42, .3]) + g3(soft) * .2 + g3(bub) * .16; c = c * g3(1 - fr * .75) + g3(fr * .75) * np.array([.86, .95, 1]); save("fridge_lane", c, mixn(normal(-gaussian_filter(cr, .9, mode="wrap") + cl * 1.5, 2.2), normal(fr, 1.1)), .07 + .62 * fr + .3 * cr)
c = img("snow_02_Diffuse", 1024); c = np.clip((np.clip(c / c.mean((0, 1)), .9, 1.12) * .9) * np.array([.9, .98, 1.04]), 0, 1); save("fridge_side", c, img("snow_02_nor_gl", 1024), .45 + .3 * img("snow_02_Rough", 1024)[..., 0])

# inside the PC: a circuit board whose traces carry light
def board(seed, dens, w=1024):
    r = np.random.RandomState(seed); G = 32; n = w // G; used = np.zeros((n, n), bool); tr = []
    for _ in range(dens):
        x, y = r.randint(0, n, 2)
        if used[y, x]: continue
        p = [(x, y)]; dx, dy = [(0, 1), (0, -1), (1, 0), (-1, 0)][r.choice(4, p=[.4, .4, .1, .1])]; used[y, x] = 1
        for _ in range(r.randint(3, 22)):
            if r.rand() < .16: dx, dy = r.choice([-1, 0, 1]), dy if dy else r.choice([-1, 1])
            X, Y = p[-1][0] + dx, p[-1][1] + dy
            if used[Y % n, X % n]: break
            used[Y % n, X % n] = 1; p.append((X, Y))
        if len(p) > 1: tr.append(p)
    def f(c, col, lw, pad, hole):
        c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)
        for i, p in enumerate(tr): c.set_source_rgb(*col(i, len(p))); c.set_line_width(lw(i)); [c.line_to(x * G + 16, y * G + 16) for x, y in p]; c.stroke()
        for i, p in enumerate(tr):
            for x, y in (p[0], p[-1]): c.set_source_rgb(*pad(i)); c.arc(x * G + 16, y * G + 16, 9, 0, 6.3); c.fill(); c.set_source_rgb(*hole); c.arc(x * G + 16, y * G + 16, 4, 0, 6.3); c.fill()
    return tr, f
for nm, seed, dn, bas, trc in (("pc_lane", 3, 230, (.008, .10, .088), (.02, .24, .2)), ("pc_side", 8, 200, (.012, .045, .055), (.02, .09, .1))):
    tr, f = board(seed, dn); lw = lambda i: 9 if i % 5 == 0 else 5; c = draw(1024, 1024, lambda c: f(c, lambda i, l: trc, lw, lambda i: (.86, .66, .3), (.01, .03, .03)), bas); m = draw(1024, 1024, lambda c: f(c, lambda i, l: (1, 1, 1), lw, lambda i: (1, 1, 1), (0, 0, 0)))[..., 0]; gold = (c[..., 0] > .5).astype(np.float32); hot = ["#22ffd0", "#ff3bd0", "#22b8ff"]
    gl = draw(1024, 1024, lambda c: f(c, lambda i, l: hexc(hot[i % 3]) if i % 2 == 0 and l > 4 else (0, 0, 0), lambda i: 4, lambda i: (0, 0, 0), (0, 0, 0))); mask = noise(1024, 1024, .8, 6); c = c * g3(.86 + .28 * mask); save(nm, c, mixn(normal(gaussian_filter(m, 1.2, mode="wrap"), 2.6), normal(mask, .3)), .3 + .1 * mask - .1 * gold, gl if nm == "pc_lane" else gl * .4)
print("surfaces done")
