# The third ring: four more islands, a road that joins every island to the next one, new lanes and trails on the big island,
# and more land to claim. Reads the third bake (tools/town/base3) and only ever adds. Run: python3 expand3.py
import numpy as np, json, os, brotli, math
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt, map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = HERE + "/base3"; OUT = HERE + "/../../public/town/world"
J = json.load(open(BASE + "/island.json")); rd = lambda n: np.frombuffer(brotli.decompress(open(f"{BASE}/{n}.br", "rb").read()), np.uint8)
H = 768; N = H + 1; b = rd("height.bin"); u = (b[:N * N].astype(np.int64) | (b[N * N:].astype(np.int64) << 8)).reshape(N, N).copy(); u[:, 0] = np.cumsum(u[:, 0]); q0 = np.cumsum(u, axis=1) & 65535; h0 = (q0 / 300. - 20.).astype(np.float32); h = h0.copy()
K = rd("ground.bin").reshape(12, 768, 768).copy(); th = np.frombuffer(brotli.decompress(open(BASE + "/things.bin.br", "rb").read()), np.int16).reshape(5, -1).copy()
ax = (np.arange(N) * 2 - H).astype(np.float32); X, Z = np.meshgrid(ax, ax); rs = np.random.RandomState(91); D = lambda x, z: np.hypot(X - x, Z - z)
def noise(cell, seed): r = np.random.RandomState(seed); n = int(2 * H / cell) + 5; g = r.rand(n, n).astype(np.float32); co = np.arange(N) * 2 / cell + 1; return map_coordinates(g, np.meshgrid(co, co, indexing="ij"), order=3, mode="nearest")
def fbm(cell, seed, o=4): return sum(noise(max(2.5, cell / 2 ** i), seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1)); mix = lambda a, b, k: a + (b - a) * k; at = lambda A, x, z: map_coordinates(A, [(np.asarray(z) + H) / 2, (np.asarray(x) + H) / 2], order=1, mode="nearest"); one = lambda A, x, z: float(at(A, [x], [z])[0])
PL = {k: np.zeros((N, N), np.float32) for k in "sand rock snow dirt desert grove pink green pave gold coast ash".split()}; order = list(PL); pr = lambda k, v: PL.__setitem__(k, np.maximum(PL[k], v))
new = np.zeros((N, N), bool); POI = []; ISL = {}
def isle(id, name, x, z, R, r, flat, y, seed, top, wob=.2, rim=22):
    global h, new
    a = np.arctan2(Z - z, X - x); w = np.interp(a, np.linspace(-math.pi, math.pi, 97), gaussian_filter(np.random.RandomState(seed).rand(97), 5, mode="wrap") * 4 - 2); q = R * (1 + wob * w * .8) + (fbm(38, seed) - .5) * 20 - D(x, z); g = mix(-17, top, sm(-20, rim, q)) + (fbm(46, seed + 3) - .5) * 7 * sm(4, 30, q); k = sm(-26, -14, q); h = np.maximum(h, mix(-18, g, k)); h = mix(h, y, sm(flat + 15, flat, D(x, z)) * (q > -30)); new |= q > -26; ISL[id] = q; POI.append(dict(id=id, name=name, x=x, z=z, r=r, flat=flat)); return q
isle("uptown", "Uptown", 632, -215, 104, 112, 78, 5.4, 211, 6, .12)
isle("yard", "Rustbucket Flats", -652, -396, 78, 84, 48, 5, 223, 6, .2)
isle("court", "The Sunken Court", 626, 318, 72, 80, 34, 6, 229, 7, .16); d = D(626, 318); h = mix(h, -.6, sm(23.5, 22, d) * sm(9.5, 11, d))     # a ring of water round the middle
isle("mill", "Windmill Key", -640, 336, 72, 82, 30, 5, 239, 6.4, .18)

# ----- the roads -----
def spline(p, n=16):
    p = [np.array(v, float) for v in p]; o = []
    for i in range(len(p) - 1):
        a_, b_, c_, e_ = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for j in range(n): t = j / n; o.append(.5 * (2 * b_ + (c_ - a_) * t + (2 * a_ - 5 * b_ + 4 * c_ - e_) * t * t + (3 * b_ - a_ - 3 * c_ + e_) * t ** 3))
    return np.array(o + [p[-1]])
def even(p, st): ln = np.array(p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(ln, axis=0).T))]; m = max(2, int(round(s[-1] / st)) + 1); t = np.linspace(0, s[-1], m); return np.stack([np.interp(t, s, ln[:, 0]), np.interp(t, s, ln[:, 1])], 1)
U = lambda p: [(632 + a, -215 + b) for a, b in p]
BOARDS = [(-110, 343), (-122, 343)]; BUILT = np.array(json.load(open(BASE + "/built.json")))     # what already stands there: [x, z, how far it reaches]
LANES = [
    # the coast road, from the harbor round to the north shore, and down past the Grindstone
    ("road", [(366, -38), (350, -64), (342, -100), (350, -148), (344, -212), (308, -278), (240, -322), (176, -344), (128, -372)]), ("road", [(366, -38), (374, 4), (386, 48), (404, 96), (424, 150), (434, 200), (426, 244)]), ("road", [(316, 232), (328, 240), (336, 244)]),
    # the south shore, and the farm down to the beach
    ("road", [(308, 246), (308, 290), (276, 328), (222, 338), (160, 332), (96, 334), (30, 314), (-18, 302), (-58, 314)]), ("road", [(-170, 200), (-160, 254), (-126, 292), (-92, 310), (-58, 314)]),
    # the Long Road: every island to the next
    ("road", [(128, -372), (116, -420), (100, -490), (92, -554)]), ("road", [(92, -554), (30, -548), (-50, -556), (-122, -560)]), ("road", [(-206, -604), (-262, -596), (-324, -566), (-386, -528)]), ("road", [(-536, -540), (-588, -486), (-624, -446), (-640, -436)]), ("road", [(-652, -352), (-654, -312), (-650, -272), (-640, -236)]),
    ("road", [(-616, -86), (-618, -10), (-606, 76), (-588, 142)]), ("road", [(-596, 232), (-616, 272), (-634, 312)]), ("road", [(-634, 366), (-622, 408), (-596, 446), (-574, 470)]), ("road", [(-524, 506), (-456, 528), (-380, 534), (-310, 522), (-256, 512)]), ("road", [(-244, 512), (-226, 456), (-196, 390), (-186, 340), (-178, 300), (-150, 280), (-124, 292)]),
    ("road", [(-176, 604), (-130, 616), (-60, 622), (10, 624)]), ("road", [(158, 594), (204, 596), (246, 588), (268, 562), (280, 542)]), ("road", [(330, 512), (314, 460), (278, 396), (246, 334)]), ("road", [(398, 552), (446, 532), (490, 500), (522, 470)]), ("road", [(594, 452), (616, 414), (628, 384), (626, 352)]), ("road", [(630, 284), (640, 240), (640, 206), (632, 184)]),
    ("road", [(670, 15), (670, -40), (650, -104), (632, -140)]), ("road", [(632, -290), (618, -340), (590, -384), (556, -412)]), ("road", [(468, -556), (436, -584), (404, -592), (374, -590)]), ("road", [(286, -558), (228, -530), (160, -520), (92, -554)]), ("road", [(-404, 96), (-446, 128), (-496, 160), (-548, 184)]), ("road", [(-394, 38), (-428, -10), (-476, -76), (-556, -122)]),
    # Uptown's streets
    ("street", U([(-56, -32), (-48, -40), (48, -40), (56, -32), (56, 32), (48, 40), (-48, 40), (-56, 32), (-56, -32)])), ("road", U([(0, -40), (0, 0), (0, 40)])), ("road", U([(-56, 0), (0, 0), (56, 0)])), ("road", U([(0, 40), (0, 58), (0, 75)])), ("road", U([(0, -40), (0, -58), (0, -75)])),
    # the yard's oval
    ("road", [(-652 + 32 * math.cos(a), -396 + 21 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)]), ("road", [(-640, -436), (-644, -426), (-648, -417.4)]), ("road", [(-652, -374.6), (-652, -364), (-652, -352)]),
    # trails
    ("trail", [(96 + 65 * math.cos(a), 197 + 62 * math.sin(a)) for a in np.linspace(.35, 2 * math.pi - .35, 26)]), ("trail", [(-292, -106), (-300, -158), (-268, -206), (-214, -214), (-166, -204)]), ("trail", [(204, -230), (150, -262), (100, -272), (58, -276)]), ("trail", [(-326, 300), (-352, 250), (-384, 190), (-392, 140), (-384, 106)]), ("trail", [(-12, -72), (0, -116), (-2, -168), (-24, -214)]), ("trail", [(286, 62), (304, 92), (312, 128), (350, 158), (378, 204)]), ("trail", [(-640, 366), (-662, 352), (-668, 326), (-646, 306), (-622, 316)]), ("trail", [(626, 352), (626, 346), (626, 343)]),
]
J["roads"][3]["p"] = J["roads"][3]["p"][2:]      # it started inside somebody's kitchen
for x, z in BOARDS: k = (np.abs(X - x) < 7.5) & (np.abs(Z - z) < 5.5); h[k] = np.minimum(h[k], 1.7)      # sand had drifted over the boards
nr = []; dist = np.full((N, N), 1e3, np.float32); keep = np.zeros((N, N), np.float32)
for p in J["places"] + POI: keep = np.maximum(keep, sm(p["flat"] + 9, p["flat"] + 1, D(p["x"], p["z"])) if p["flat"] else 0)
for x, z, *_ in J["homes"]: keep = np.maximum(keep, sm(17, 12, np.maximum(np.abs(X - x), np.abs(Z - z))))
for r in J["roads"]:
    m = np.ones((N, N), bool)
    for a_, b_ in zip(r["p"], r["p"][1:]):
        for t in np.linspace(0, 1, 4): m[int(round((a_[1] + (b_[1] - a_[1]) * t + H) / 2)), int(round((a_[0] + (b_[0] - a_[0]) * t + H) / 2))] = False
    dd = distance_transform_edt(m) * 2; keep = np.maximum(keep, sm(9, 4, dd)); dist = np.minimum(dist, dd + (1.5 if r["k"] == "road" else 5))
for kind, L in LANES:
    s = even(spline(L) if kind != "street" and (len(L) > 3 or kind == "trail") else L, 3); f = even(s, 1); street = kind == "street"; kind = "road" if street else kind; W = 5.4 if kind == "road" else 2.6
    # the ground under it: cut through the bumps, fill the dips, and leave deep water to the bridges
    y = at(h, f[:, 0], f[:, 1]); wet = y < -1.2; g = np.where(wet, np.nan, np.maximum(y, 2.9 if kind == "road" else y)); ok = ~np.isnan(g); ok[[0, -1]] = True; g = np.where(np.isnan(g), 2.9, g); [print("wet end", kind, f[q].round(), round(float(y[q]), 1)) for q in (0, -1) if y[q] < 1.5]; g = np.interp(np.arange(len(g)), np.nonzero(ok)[0], g[ok]); g = np.concatenate([np.full(1, g[0]), gaussian_filter1d(g, 18 if kind != "trail" else 14, mode="nearest")[1:]]); e = np.minimum(1, np.minimum(np.arange(len(g)), np.arange(len(g))[::-1]) / 14); g = mix(np.maximum(y, 2.9 if kind == "road" else -9), g, e)
    i = np.clip(np.round((f + H) / 2).astype(int), 0, N - 1); m = np.ones((N, N), bool); P_ = np.zeros((N, N), np.float32); w_ = np.zeros((N, N), bool)
    for (cx, cz), gy, we in zip(i, g, wet): m[cz, cx] = False; P_[cz, cx] = gy; w_[cz, cx] = we
    dd, (iz, ix) = distance_transform_edt(m, return_indices=True); dd = dd * 2; k = sm(W + 9, W, dd) * (~w_[iz, ix]) * (1 - keep); h = mix(h, P_[iz, ix], k); dist = np.minimum(dist, dd + (0 if kind == "road" else 2.5)); nr.append(dict(k=kind, p=[[round(float(a_), 2), round(float(b_), 2)] for a_, b_ in s]))
    if kind == "trail": pr("dirt", sm(3.4, 1.6, dd))
    keep = np.maximum(keep, sm(W + 3, W - 1, dd) * (~w_[iz, ix]))
touched = np.abs(h - h0) > .02

# ----- land to claim -----
homes = [list(q) for q in J["homes"]]; HOME = len(homes); taken_h = [(q[0], q[1]) for q in homes]; gz, gx = np.gradient(h, 2); slope = np.hypot(gx, gz)
def plot(cx, cz, r, n, gap=33):
    global h
    for _ in range(9000):
        if n <= 0: return
        a, d_ = rs.rand() * 6.283, r * math.sqrt(rs.rand()); x, z = round((cx + math.cos(a) * d_) / 2) * 2, round((cz + math.sin(a) * d_) / 2) * 2
        if any(math.hypot(x - a_, z - b_) < gap for a_, b_ in taken_h) or any(math.hypot(x - p["x"], z - p["z"]) < max(p["flat"], 26) + 15 for p in J["places"] + POI): continue
        if (np.maximum(np.abs(BUILT[:, 0] - x), np.abs(BUILT[:, 1] - z)) < 12.5 + BUILT[:, 2]).any(): continue
        m = np.maximum(np.abs(X - x), np.abs(Z - z)); q = m < 12
        if one(dist, x, z) < 19 or h[q].min() < 3 or np.ptp(h[q]) > 6.5 or h[m < 17].min() < 1.6: continue
        y = round(float(np.median(h[q])), 2); h = mix(h, y, sm(17, 11.5, m)); homes.append([x, z, y]); taken_h.append((x, z)); keep[:] = np.maximum(keep, sm(17, 12, m)); n -= 1
for q in ((-640, 336, 66, 6), (-652, -396, 74, 3), (626, 318, 70, 2), (632, -215, 104, 2), (-455, -590, 110, 1), (105, -628, 104, 1), (330, 590, 104, 2), (-250, 590, 106, 2), (90, 635, 110, 1), (575, 520, 104, 1), (-645, -170, 110, 2), (640, 90, 126, 2), (200, 290, 90, 3), (300, -210, 120, 4), (-330, 180, 110, 3), (-200, -300, 130, 3), (330, 60, 90, 3)): plot(*q)
MAIN = len(homes)
for q in ((0, 60, 330, 12), (-60, -30, 330, 8), (632, -215, 104, 1), (-645, -170, 110, 1), (-250, 590, 106, 1), (640, 90, 126, 1)): plot(*q, gap=29)
for q in homes[MAIN:]: q.append(1)
print("homes", HOME, "->", MAIN, "and", len(homes) - MAIN, "on the other side")

# ----- what the ground is made of -----
gz, gx = np.gradient(h, 2); slope = np.hypot(gx, gz); nz = fbm(18, 330); land = new & (h > -1); I = {k: v > -20 for k, v in ISL.items()}
pr("sand", sm(3.9, 2.7, h + (nz - .5) * 1.4) * land); pr("rock", sm(.8, 1.2, slope + (nz - .5) * .3) * land)
pr("pave", sm(82, 78, D(632, -215)) * I["uptown"]); pr("dirt", sm(.4, .62, fbm(24, 401)) * .9 * I["yard"] * sm(3, 5, h)); pr("dirt", sm(52, 44, D(-652, -396)) * .75); pr("desert", sm(.35, .6, fbm(30, 407)) * .5 * I["yard"] * sm(3, 5, h)); pr("grove", .75 * I["court"] * sm(3, 5, h)); pr("pave", (sm(30, 28, D(626, 318)) * sm(22, 23.5, D(626, 318)) + sm(10, 9, D(626, 318))) * .9); pr("gold", sm(.36, .55, fbm(28, 419)) * .8 * I["mill"] * sm(3, 5, h))
pr("green", np.clip(1 - PL["rock"] * 1.2 - PL["sand"] - PL["dirt"] - PL["ash"] * 1.3 - PL["grove"] - PL["pave"] * 1.4 - PL["gold"], 0, 1) * (h > 1.5) * land)
nw = new[:768, :768] & (h[:768, :768] > -8)
for k, id in enumerate(order):
    v = np.round(np.clip(PL[id][:768, :768], 0, 1) * 255).astype(np.uint8); K[k] = np.where(nw, v, K[k])
    if id == "dirt": K[k] = np.maximum(K[k], v)      # trails on ground that was already there

fill = (h[:768, :768] > .3) & (h0[:768, :768] < -.2) & ~new[:768, :768]
for k, id in enumerate(order): K[k] = np.where(fill, 255 if id == "sand" else 0, K[k])     # new shore is sand

# ----- what grows there: anything standing in a road or a yard moves to the new woods -----
KIND = J["kinds"]; free = land & (h > 1.7) & (dist > 9) & (slope < .8) & (keep < .1); flat = np.zeros((N, N), bool)
for p in POI: flat |= D(p["x"], p["z"]) < p["flat"] + 3
free &= ~flat; items = []; taken = {}
def spot(dens, gap, tries=4000):
    p = np.clip(dens, 0, 1).astype(np.float64) * free
    if p.sum() <= 0: return None
    for i in rs.choice(N * N, size=tries, p=p.ravel() / p.sum()):
        z, x = divmod(int(i), N); x, z = x * 2 - H + rs.rand() * 1.6 - .8, z * 2 - H + rs.rand() * 1.6 - .8; cu, cv = int(x // 6), int(z // 6); r_ = int(gap // 6) + 1
        if any(math.hypot(x - a_, z - b_) < (gap + g2) / 2 for u_ in range(-r_, r_ + 1) for v_ in range(-r_, r_ + 1) for a_, b_, g2 in taken.get((cu + u_, cv + v_), ())): continue
        taken.setdefault((cu, cv), []).append((x, z, gap)); return x, z
moved = 0; woods = sum((v > 4).astype(float) for v in ISL.values()); old = (~new) & (h > 4) & (K[7][np.minimum(np.arange(N), 767)][:, np.minimum(np.arange(N), 767)] > 120); full = np.ones((N, N), bool); full[np.clip(((th[2] / 32 + H) / 2).round().astype(int), 0, N - 1), np.clip(((th[1] / 32 + H) / 2).round().astype(int), 0, N - 1)] = False; full = distance_transform_edt(full) * 2; free |= old & (dist > 9) & (slope < .7) & (keep < .1) & (full > 6); _ = sum((v > 4).astype(float) for v in ISL.values())
for i in range(th.shape[1]):
    x, z = th[1, i] / 32, th[2, i] / 32
    if one(dist, x, z) < 6.5 or any(max(abs(x - a_[0]), abs(z - a_[1])) < 13 for a_ in homes[HOME:]):
        s = spot(woods * .5 + old * .5, 5); th[1, i], th[2, i] = round(s[0] * 32), round(s[1] * 32); moved += 1
print("moved", moved)
def put(kind, n, dens, gap, s0=.85, s1=1.3):
    c = 0
    for _ in range(n):
        s = spot(dens, gap, 60)
        if s: items.append((KIND.index(kind), *s, s0 + rs.rand() * (s1 - s0), rs.rand())); c += 1
    print(kind, c, end="  ")
I_ = {k: (v > 3).astype(float) for k, v in ISL.items()}; G = 1 - np.clip(PL["sand"], 0, 1); S_ = PL["sand"] * (h > 2.2)
put("palm", 40, S_ * (I_["uptown"] + I_["mill"] + I_["court"]), 8, .9, 1.5); put("oak", 40, G * (I_["uptown"] + I_["mill"]), 9, .9, 1.5); put("birch", 26, G * I_["mill"], 8, .9, 1.3); put("deadtree", 30, G * I_["yard"], 9, .8, 1.4); put("pine", 34, G * I_["court"], 8, .9, 1.6); put("bush", 110, G * woods, 4.6, .8, 1.5); put("fern", 60, G * I_["court"], 4, .9, 1.7); put("boulder", 34, woods, 9, .7, 2); put("rock", 50, woods, 7, .5, 1.3); print()

# ----- write it down -----
br = lambda n, d_: (open(f"{OUT}/{n}.br", "wb").write(brotli.compress(d_, quality=11, lgwin=22)), print(n, len(d_), os.path.getsize(f"{OUT}/{n}.br")))
q16 = np.where(np.abs(h - h0) > .02, np.round((h + 20) * 300).clip(0, 65535).astype(np.int64), q0); dx = np.diff(q16, axis=1, prepend=0); dx[1:, 0] = np.diff(q16[:, 0]); w = (dx & 65535).astype(np.uint16)
br("height.bin", (w & 255).astype(np.uint8).tobytes() + (w >> 8).astype(np.uint8).tobytes()); br("ground.bin", K.tobytes()); it = np.array([(k, round(x * 32), round(z * 32), round(s * 1000), int(a_ * 65535) - 32768) for k, x, z, s, a_ in items], np.int16).T
br("things.bin", np.concatenate([th, it], 1).astype(np.int16).tobytes()); J.update(places=J["places"] + POI, homes=homes, roads=J["roads"] + nr, count=th.shape[1] + it.shape[1]); json.dump(J, open(f"{OUT}/island.json", "w"), separators=(",", ":"))
