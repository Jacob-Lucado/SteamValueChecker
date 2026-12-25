# Bakes Hometown's island: heights, ground kinds, water, roads, homesteads and where every tree and rock stands.
# Run: python3 island.py   (needs /tmp/town/erode.so, built from erode.c)
import numpy as np, ctypes, json, os, brotli, math
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates, zoom
H = 512; N = 2 * H + 1; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "town", "world"); os.makedirs(OUT, exist_ok=True)
ax = np.arange(N) - H; X, Z = np.meshgrid(ax.astype(np.float32), ax.astype(np.float32)); rs = np.random.RandomState(20)
def noise(cell, seed):
    r = np.random.RandomState(seed); n = int(N / cell) + 5; g = r.rand(n, n).astype(np.float32); co = np.arange(N) / cell + 1; return map_coordinates(g, np.meshgrid(co, co, indexing="ij"), order=3, mode="nearest")
def fbm(cell, seed, o=5): return sum(noise(cell / 2 ** i, seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
def ridge(cell, seed, o=5): return sum((1 - np.abs(noise(cell / 2 ** i, seed + i) * 2 - 1)) ** 2 * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1)); mix = lambda a, b, k: a + (b - a) * k
D = lambda x, z: np.hypot(X - x, Z - z)

# ---------- places: name, where, how far it reaches, level ground (radius, height) ----------
POI = [
 ("plaza", "Hometown Plaza", 0, 10, 92, (62, 15)), ("neon", "Neon Heights", 226, 24, 100, (76, 13)), ("acres", "Golden Acres", -205, 150, 105, (52, 13)),
 ("blossom", "Blossom Ridge", -268, -78, 98, (30, 44)), ("peak", "Whitecap Peak", -36, -262, 140, (12, 132)), ("grove", "Glowcap Grove", 232, -214, 100, (30, 14)),
 ("lake", "Lantern Lake", 96, 196, 96, None), ("boardwalk", "Boardwalk Bay", -62, 366, 100, (0, 4)), ("ruins", "Forgotten Ruins", -372, 70, 78, (34, 18)),
 ("mesa", "Rusty Mesa", 316, 236, 118, (24, 12)), ("harbor", "Cargo Harbor", 398, -40, 80, (0, 4)), ("light", "Lighthouse Point", -318, 330, 62, (13, 16)), ("lodge", "Frostbite Lodge", -140, -196, 60, (24, 52)) ]
P = {p[0]: p for p in POI}
# ---------- the lay of the land ----------
ang = np.arctan2(Z, X); d = np.hypot(X, Z * 1.02); wob = lambda k, s: np.interp(ang, np.linspace(-math.pi, math.pi, 257), (lambda r: gaussian_filter(np.tile(r, 3), 257 / k / 2.5, mode="wrap")[257:514])(np.random.RandomState(s).rand(257)) )
coast = 424 + (wob(6, 8) - .5) * 330 + (wob(15, 5) - .5) * 190 + (fbm(60, 90) - .5) * 60
coast = np.maximum(coast, 452 * np.exp(-(((ang - math.atan2(330, -318)) / .16) ** 2)) + 40); coast = np.maximum(coast, 446 * np.exp(-(((ang + .1) / .3) ** 4))); coast = np.maximum(coast, 420 * np.exp(-(((ang - math.atan2(236, 316)) / .32) ** 4))); coast = np.maximum(coast, 425 * np.exp(-(((ang + math.atan2(262, -36)) / .3) ** 4))); coast = np.minimum(coast, 440 + 0 * coast); inland = coast - d
south = sm(200, 330, Z) * sm(230, 120, np.abs(X + 70)); land = sm(-26, mix(np.full_like(X, 34), 92, south), inland)
h = mix(-16, 11, land) + (fbm(150, 11) - .46) * 46 * sm(20, 130, inland) * (1 - .8 * south) + (fbm(42, 30) - .5) * 9 * sm(10, 60, inland) * (1 - .6 * south)
g = lambda x, z, a, b: np.exp(-(((X - x) / a) ** 2 + ((Z - z) / b) ** 2))
# the mountain and its shoulders
r = np.hypot((X + 36) / 215, (Z + 268) / 165); k = np.clip(1 - r, 0, 1); h += (132 * k ** 1.45 * (.62 + .62 * ridge(120, 50)) + 26 * g(-150, -200, 70, 55) + 24 * g(110, -300, 80, 60)) * sm(0, 90, inland)
h += 38 * g(-272, -84, 74, 66) * sm(0, 60, inland); t = h / 7.5; ter = (np.floor(t) + sm(.35, .75, t - np.floor(t))) * 7.5; h = mix(h, ter, g(-272, -84, 66, 60) * .85)   # steps up Blossom Ridge
# the mesas: flat tops, sheer sides
m = fbm(70, 70, 4) * sm(150, 95, D(322, 240)) * sm(10, 60, inland); mesa = sm(.44, .475, m) * 24 + sm(.55, .58, m) * 20; dz = D(322, 240); h = mix(h, 12 + (fbm(60, 75) - .5) * 5, sm(150, 100, dz)) + mesa * sm(24, 50, D(316, 236)); desert = sm(165, 120, dz + (fbm(40, 77) - .5) * 40)
h += 9 * g(-372, 70, 48, 44) + 12 * g(-318, 330, 34, 32)
h = np.maximum(h, -18).astype(np.float32)
soft = (.9 * sm(16, 60, h) + .16 * land) * (1 - .75 * desert) * (1 - .6 * g(-272, -84, 90, 80)); lib = ctypes.CDLL("/tmp/town/erode.so"); hh = np.ascontiguousarray(h, np.float32); so = np.ascontiguousarray(soft, np.float32); fp = ctypes.POINTER(ctypes.c_float); lib.erode(hh.ctypes.data_as(fp), so.ctypes.data_as(fp), N, 260000); h = hh * .75 + gaussian_filter(hh, 1.5) * .25
h = np.where(inland > 46, np.maximum(h, 3.2 + .15 * h), h)
# water: the lake, the river from the snow to the sea, and a pool under the falls
def spline(p, n=14):
    p = [np.array(q, float) for q in p]; o = []
    for i in range(len(p) - 1):
        a, b, c, e = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for j in range(n): t = j / n; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3))
    return np.array(o + [p[-1]])
def near(line):
    """distance to a line, and how far along it the nearest point is"""
    ln = np.array(line); m = np.ones((N, N), bool); idx = np.full((N, N), -1); s = np.concatenate([np.linspace(ln[i], ln[i + 1], max(2, int(np.hypot(*(ln[i + 1] - ln[i])) * 2)), endpoint=False) for i in range(len(ln) - 1)] + [ln[-1:]]); f = np.linspace(0, 1, len(s)); ii = np.clip(np.round(s + H).astype(int), 0, N - 1); m[ii[:, 1], ii[:, 0]] = False; idx[ii[:, 1], ii[:, 0]] = np.arange(len(s)); dist, (a, b) = distance_transform_edt(m, return_indices=True); return dist, f[idx[a, b]], s
LAKE = dict(x=96, z=198, rx=72, rz=48); q = np.hypot((X - 96) / 72, (Z - 198) / 48) + (fbm(30, 81) - .5) * .35
h = mix(h, 3 + (h - 3) * .2, sm(1.8, 1.12, q)); h = mix(h, -7, sm(1.04, .55, q))
RIVER = [(52, -148), (74, -124), (104, -96), (122, -60), (112, -14), (124, 40), (112, 92), (104, 150), (100, 200), (118, 246), (150, 286), (158, 336), (176, 392), (190, 470)]
rd, rt, _ = near(spline(RIVER)); w = 6.5 + fbm(26, 83) * 6; keep = sm(.85, 1.3, q) * sm(6, 40, inland + 14 * (Z < 0)); h = mix(h, 3 + (h - 3) * .12, sm(34, 9, rd - w) * keep); h = mix(h, -3.2, sm(3, -3.5, rd - w) * keep)
pool = D(50, -152); h = mix(h, -4, sm(17, 9, pool)); 
for id, name, x, z, rad, fl in POI:
    if fl and fl[0]:
        dd = D(x, z)
        if id == "peak": # a real summit: ribs of rock running down from it instead of a round plug
            an = np.arctan2(Z - z, X - x); rib = ridge(46, 61, 4); fall = np.maximum(dd - fl[0], 0); h = np.maximum(h, fl[1] - fall * (1.02 + .34 * np.cos(an * 5 + 1.3 + fbm(60, 66) * 5) + .2 * np.cos(an * 2 + .6)) - (1 - rib) * np.minimum(fall, 22) * 1.15)
        h = mix(h, fl[1], sm(fl[0] + (7 if id == "peak" else 34), fl[0], dd))
# shaped spots: the beach, the quay, the tarn on the ridge
h = mix(h, np.clip(1.2 + (352 - Z) * .07, -9, 5.5), sm(120, 80, np.hypot((X + 62) / 1.15, (Z - 372) * 1.25)) ); qx = sm(388, 392, X) * sm(462, 458, X) * sm(-92, -88, Z) * sm(16, 12, Z); h = mix(h, 4, sm(60, 20, np.hypot(X - 380, Z + 40)) * sm(420, 410, X)); h = np.where((X > 418) & (np.abs(Z + 40) < 80), np.minimum(h, -8), h); h = mix(h, 4, sm(372, 380, X) * sm(419, 417.5, X) * sm(-96, -90, Z) * sm(18, 12, Z))

# ---------- roads and trails ----------
ROADS = [ # asphalt, 7 m wide
 [(62, 4), (100, 0), (124, 2), (150, 10), (164, 18)], [(-58, 26), (-100, 50), (-140, 96), (-160, 132)], [(0, 74), (-14, 120), (-8, 170), (-24, 230), (-52, 286), (-58, 330)],
 [(-24, -48), (-66, -78), (-110, -112), (-124, -150), (-136, -176)], [(288, 6), (330, -12), (366, -34), (380, -38)], [(232, 96), (246, 140), (272, 190), (296, 220)], [(-10, 170), (40, 268), (100, 268), (134, 268), (190, 262), (250, 246), (296, 238)] ]
TRAILS = [ # dirt, 4 m
 [(-62, 0), (-120, -14), (-170, -24), (-206, -56), (-236, -46), (-250, -74), (-264, -78)], [(-140, -214), (-120, -246), (-84, -232), (-60, -206), (-22, -214), (-4, -238), (-20, -256), (-34, -262)], [(236, -44), (244, -92), (226, -140), (230, -190)],
 [(-256, 150), (-306, 132), (-344, 96), (-360, 82)], [(-216, 200), (-250, 254), (-290, 296), (-312, 322)], [(-90, 350), (-160, 336), (-230, 318), (-296, 322)], [(-268, -50), (-292, 0), (-330, 40), (-352, 58)], [(46, -44), (64, -86), (84, -130), (70, -160)], [(136, -66), (178, -120), (214, -190)] ]
rinfo = []; road = np.full((N, N), 1e3, np.float32); trail = road.copy(); flat0 = h.copy()
for kind, L in [("road", l) for l in ROADS] + [("trail", l) for l in TRAILS]:
    s = spline(L); dist, along, pts = near(s); ys = map_coordinates(gaussian_filter(h, 3), [pts[:, 1] + H, pts[:, 0] + H], order=1); lo = 2.4; ys = np.maximum(gaussian_filter(ys, 26 if kind == "road" else 14, mode="nearest"), lo)
    prof = np.interp(along, np.linspace(0, 1, len(ys)), ys); w2 = 3.6 if kind == "road" else 2.2; wet = (rd < 17) & (keep > .5); k = sm(w2 + 13, w2 + .8, dist); 
    h = np.where(wet, h, mix(h, prof, k)); (road if kind == "road" else trail)[:] = np.minimum(road if kind == "road" else trail, dist); rinfo.append((kind, pts, ys))
for id, name, x, z, rad, fl in POI:
    if fl and fl[0]: h = mix(h, fl[1], sm(fl[0] + 5, fl[0] - 4, D(x, z)))

# ---------- homesteads: 20 m corners on fairly level, dry ground, spread out ----------
HS = 20; gz, gx = np.gradient(gaussian_filter(h, 4)); slope = np.hypot(gx, gz); lv = gaussian_filter(np.abs(h - gaussian_filter(h, 9)), 6); wetd = distance_transform_edt(h > 1.2); allroad = np.minimum(road, trail); homes = []; cand = [(x, z) for x in range(-470, 471, 6) for z in range(-470, 471, 6)]; rs.shuffle(cand)
def okhome(x, z):
    j, i = z + H, x + H
    if wetd[j, i] < 22 or slope[j, i] > .3 or h[j, i] > 88 or not (17 < allroad[j, i] < 60): return False
    return all(math.hypot(x - p[2], z - p[3]) > (p[5][0] + 24 if p[5] and p[5][0] else 58) for p in POI)
gap = 66
while len(homes) < 60 and gap > 30:
    for x, z in cand:
        if len(homes) < 60 and all(max(abs(x - a), abs(z - b)) > gap for a, b, _ in homes) and okhome(x, z): homes.append((x, z, 0))
    gap -= 4
homes.sort(key=lambda q: math.hypot(q[0], q[1] - 10)); done = []
for x, z, _ in homes:
    y = int(round(float(np.median(h[z + H - 10:z + H + 11, x + H - 10:x + H + 11])))); dd = np.hypot(np.maximum(0, np.abs(X - x) - HS / 2 - 1.6), np.maximum(0, np.abs(Z - z) - HS / 2 - 1.6)); h = mix(h, y, sm(13, 0, dd)); done.append((x, z, y))
homes = done; print("homes", len(homes), "gap", gap)

# ---------- what the ground is made of ----------
gz, gx = np.gradient(h); slope = np.hypot(gx, gz); nz = fbm(24, 120)
snow = sm(46, 60, h + (nz - .5) * 16) * sm(-90, -140, Z) * sm(1.7, 1.0, slope); sand = np.maximum(sm(3.6, 2.4, h + (nz - .5) * 1.2) * sm(-30, 6, 90 - inland + 200 * (h < 1.5)), sm(5.6, 4.6, h) * south * sm(300, 320, Z + (nz - .5) * 26)); rock = sm(.78, 1.15, slope + (nz - .5) * .3) * (1 - snow * .5)
grove = sm(112, 74, D(232, -214) + (nz - .5) * 40); pink = sm(112, 70, D(-268, -78) + (nz - .5) * 40); gold = sm(118, 84, D(-205, 150) + (nz - .5) * 40)
dirt = np.maximum(sm(3.0, 1.7, trail + (nz - .5) * 2.2), sm(5.4, 4.0, road + (nz - .5) * 1.5) * .9); green = np.clip(1 - snow - rock * 1.2 - sand - dirt - desert, 0, 1) * (h > 1.4)
for id in ("plaza", "neon"): green *= sm(P[id][5][0] - 6, P[id][5][0] + 2, D(P[id][2], P[id][3]))
harbor = sm(366, 374, X) * sm(-98, -92, Z) * sm(20, 14, Z) * (h > 2); green *= 1 - harbor
a8 = lambda v: np.round(np.clip(v[::2, ::2][:512, :512], 0, 1) * 255).astype(np.uint8)
A = np.dstack([a8(sand), a8(rock), a8(snow), a8(dirt)]); B = np.dstack([a8(desert), a8(grove), a8(np.maximum(pink, 0)), a8(green)]); 
pave = np.maximum.reduce([sm(P["plaza"][5][0] - 1, P["plaza"][5][0] - 3, D(0, 10)), sm(P["neon"][5][0] - 1, P["neon"][5][0] - 3, D(226, 24)), harbor]); C = np.dstack([a8(pave), a8(gold), a8(sm(24, 0, wetd * 0 + distance_transform_edt(h > 0))), a8(np.zeros_like(h))])

# ---------- what grows and lies about ----------
KIND = ["oak", "pine", "birch", "cherry", "palm", "shroom", "cactus", "rock", "boulder", "bush", "log", "snowpine", "deadtree", "stump", "crystal", "redrock", "autumn", "fern"]; items = []; occ = np.full((N, N), 1e3, np.float32); free = np.ones((N, N), bool)
for x, z, y in homes: free[z + H - 13:z + H + 14, x + H - 13:x + H + 14] = False
free &= (road > 7) & (trail > 4) & (h > 1.6)
for id, name, x, z, rad, fl in POI:
    if fl and fl[0]: free &= D(x, z) > fl[0] - 2
free &= ~((np.abs(X + 62) < 86) & (np.abs(Z - 352) < 34)); free &= ~((X > 356) & (np.abs(Z + 40) < 66)); free &= D(50, -152) > 20
forest = sm(.46, .6, fbm(85, 140, 3)); taken = {}
def put(kind, n, dens, gap, s0=.85, s1=1.3, tries=40):
    c = 0; k = KIND.index(kind); p = np.clip(dens, 0, 1) * free; w_ = p.ravel() ** 1.0; w_ = w_ / w_.sum(); pick = rs.choice(N * N, size=min(n * 14, int((p > 0).sum())), replace=False, p=w_)
    for i in pick:
        if c >= n: break
        z, x = divmod(int(i), N); cx, cz = int(x // 6), int(z // 6); r_ = int(gap // 6) + 1
        if any(math.hypot(x - a, z - b) < (gap + g2) / 2 for u in range(-r_, r_ + 1) for v in range(-r_, r_ + 1) for a, b, g2 in taken.get((cx + u, cz + v), ())): continue
        taken.setdefault((cx, cz), []).append((x, z, gap)); items.append((k, x - H + rs.rand() - .5, z - H + rs.rand() - .5, s0 + rs.rand() * (s1 - s0), rs.rand())); c += 1
    print(kind, c, end="  ")
G = np.clip(green + dirt * .2, 0, 1) * (slope < .75); base = G * (1 - snow) * (1 - grove) * (1 - pink)
put("cherry", 230, pink * G * (.2 + forest), 9, .9, 1.35); put("shroom", 170, grove * G * (.15 + forest), 9, .6, 1.9); put("palm", 150, np.maximum(sand * (h > 2.2) * sm(120, 260, Z), .0) + sm(6, 4, h) * south * .4, 9, .9, 1.3); put("cactus", 90, desert * (slope < .5), 13, .8, 1.5); put("redrock", 130, desert * (slope < 1), 12, .8, 2.6); put("deadtree", 26, desert * (slope < .5), 9)
hi = sm(24, 44, h) * sm(20, -120, Z); put("snowpine", 330, sm(34, 48, h) * sm(-90, -130, Z) * (slope < .95) * (h < 116) * (.25 + forest), 7, .8, 1.5); put("pine", 520, base * hi * (.15 + forest) + base * forest * sm(0, -160, Z) * .5 + grove * G * .25, 7, .8, 1.4)
put("autumn", 120, gold * base * (.05 + forest) + base * sm(330, 190, D(-330, 180)) * forest * .4, 10, .9, 1.3); put("birch", 260, base * (1 - hi) * sm(.52, .62, fbm(60, 150, 3)), 8, .85, 1.25); put("oak", 620, base * (1 - hi) * (.07 + forest ** 2) * (1 - gold * .8), 10, .8, 1.45)
put("boulder", 210, (rock * .5 + sm(.45, .8, slope) * .6 + .015 * G) * (h > 2) * (1 - desert) * (slope < 1.6), 12, .8, 2.4); put("rock", 420, (G * .3 + sm(.3, .6, slope)) * (1 - desert) * (h > 1.7), 8, .5, 1.3); put("bush", 900, base * (.15 + forest) + pink * G * .3 + grove * G * .3, 4.5, .7, 1.4); put("fern", 420, (forest * base + grove * G), 4, .8, 1.5); put("log", 60, base * forest, 4); put("stump", 70, base * forest, 3); put("crystal", 60, grove * G, 5, .6, 1.5); print()

# ---------- write it all down ----------
br = lambda n, b: (open(f"{OUT}/{n}.br", "wb").write(brotli.compress(b, quality=11, lgwin=22)), print(n, len(b), os.path.getsize(f"{OUT}/{n}.br")))
q16 = np.round((h[::2, ::2] + 20) * 300).clip(0, 65535).astype(np.int32); dx = np.diff(q16, axis=1, prepend=0); dx[1:, 0] = np.diff(q16[:, 0]); u = (dx & 65535).astype(np.uint16); br("height.bin", (u & 255).astype(np.uint8).tobytes() + (u >> 8).astype(np.uint8).tobytes())
br("ground.bin", b"".join(np.concatenate([A, B, C], 2)[..., k].tobytes() for k in range(12)))
it = np.array([(k, round(x * 32), round(z * 32), round(s * 1000), int(a * 65535) - 32768) for k, x, z, s, a in items], np.int16); br("things.bin", it.T.tobytes())
rr = [dict(k=k, p=[[round(float(p[i][0]), 2), round(float(p[i][1]), 2)] for i in range(0, len(p), 5)] + [[round(float(p[-1][0]), 2), round(float(p[-1][1]), 2)]]) for k, p, y in rinfo]
json.dump(dict(half=H, step=2, places=[dict(id=p[0], name=p[1], x=p[2], z=p[3], r=p[4], flat=p[5][0] if p[5] else 0) for p in POI], homes=[list(map(int, q)) for q in homes], homeSize=HS, lake=LAKE, river=[list(p) for p in RIVER], roads=rr, kinds=KIND, count=len(items)), open(f"{OUT}/island.json", "w"), separators=(",", ":"))
np.save("/tmp/town/h.npy", h); np.save("/tmp/town/m.npy", np.dstack([sand, rock, snow, dirt, desert, grove, pink, green, pave, gold])); json.dump(items, open("/tmp/town/items.json", "w"))
import cv2
sh = np.clip(1 - (gx * .5 + gz * .7), .4, 1.45); c = np.zeros((N, N, 3), np.float32); c[:] = (70, 165, 105)
for v, col in ((gold, (70, 175, 170)), (pink, (170, 150, 190)), (grove, (120, 110, 70)), (sand, (150, 215, 240)), (desert, (90, 150, 220)), (rock, (120, 125, 130)), (dirt, (90, 140, 180)), (snow, (252, 248, 244)), (pave, (175, 180, 185))): c = c * (1 - v[..., None]) + np.array(col, np.float32) * v[..., None]
c[road < 3.6] = (90, 88, 86); c *= sh[..., None]; W = h < 0; c[W] = np.stack([205 + h[W] * 5, 160 + h[W] * 6, 60 + h[W] * 3], 1).clip(20, 255); c = cv2.resize(c.clip(0, 255).astype(np.uint8), (1200, 1200), interpolation=cv2.INTER_AREA); s = 1200 / N; tc = {"oak": (40, 110, 50), "pine": (60, 90, 30), "snowpine": (120, 130, 90), "cherry": (190, 130, 240), "palm": (50, 170, 90), "shroom": (200, 80, 190), "cactus": (60, 130, 60), "birch": (70, 170, 110), "autumn": (40, 120, 230), "boulder": (110, 110, 110)}
for k, x, z, sc, a in items:
    if KIND[k] in tc: cv2.circle(c, (int((x + H) * s), int((z + H) * s)), 3, tc[KIND[k]], -1)
for x, z, y in homes: cv2.rectangle(c, (int((x - 10 + H) * s), int((z - 10 + H) * s)), (int((x + 10 + H) * s), int((z + 10 + H) * s)), (40, 90, 255), 2)
for p in POI: cv2.putText(c, p[1], (int((p[2] + H) * s) - 60, int((p[3] + H) * s)), 0, .6, (0, 0, 0), 4); cv2.putText(c, p[1], (int((p[2] + H) * s) - 60, int((p[3] + H) * s)), 0, .6, (255, 255, 255), 2)
cv2.imwrite("/tmp/town/map.jpg", c, [1, 88])
