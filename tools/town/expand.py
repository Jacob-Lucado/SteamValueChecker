# Puts the new islands round the old one. Reads the first bake (tools/town/base) and leaves it exactly as it was:
# homesteads, trees and roads keep their places and their numbers. Run: python3 expand.py
import numpy as np, json, os, brotli, math
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = HERE + "/base"; OUT = HERE + "/../../public/town/world"
J = json.load(open(BASE + "/island.json")); rd = lambda n: np.frombuffer(brotli.decompress(open(f"{BASE}/{n}.br", "rb").read()), np.uint8)
n0 = 513; b = rd("height.bin"); u = b[:n0 * n0].astype(np.int64) | (b[n0 * n0:].astype(np.int64) << 8); u = u.reshape(n0, n0); first = np.cumsum(u[:, 0]); u = u.copy(); u[:, 0] = first; old = (np.cumsum(u, axis=1) & 65535) / 300. - 20.
K0 = rd("ground.bin").reshape(12, 512, 512).astype(np.float32) / 255; th = np.frombuffer(brotli.decompress(open(BASE + "/things.bin.br", "rb").read()), np.int16).reshape(5, -1)
H = 768; N = H + 1; ax = (np.arange(N) * 2 - H).astype(np.float32); X, Z = np.meshgrid(ax, ax); rs = np.random.RandomState(61); off = (H - 512) // 2
def noise(cell, seed): r = np.random.RandomState(seed); n = int(2 * H / cell) + 5; g = r.rand(n, n).astype(np.float32); co = np.arange(N) * 2 / cell + 1; return map_coordinates(g, np.meshgrid(co, co, indexing="ij"), order=3, mode="nearest")
def fbm(cell, seed, o=4): return sum(noise(max(2.5, cell / 2 ** i), seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
def ridge(cell, seed, o=4): return sum((1 - np.abs(noise(max(2.5, cell / 2 ** i), seed + i) * 2 - 1)) ** 2 * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1)); mix = lambda a, b, k: a + (b - a) * k; D = lambda x, z: np.hypot(X - x, Z - z)
h = np.full((N, N), -18., np.float32); h[off:off + n0, off:off + n0] = old; edge = np.maximum(np.abs(X), np.abs(Z)); h = np.where(edge > 440, np.minimum(h, mix(h, np.full_like(h, -18.), sm(448, 508, edge) * sm(-1, -5, h))), h)
OLDLAND = np.zeros((N, N), bool); OLDLAND[off:off + n0, off:off + n0] = old > -4
PL = {k: np.zeros((N, N), np.float32) for k in "sand rock snow dirt desert grove pink green pave gold ash".split()}; order = ["sand", "rock", "snow", "dirt", "desert", "grove", "pink", "green", "pave", "gold", "coast", "ash"]
def isle(x, z, R, seed, top=8, wob=.28, rim=26):
    """a blob of land: how far in from its shore every spot is, and gentle ground on it"""
    a = np.arctan2(Z - z, X - x); r = R * (1 + wob * (np.interp(a, np.linspace(-math.pi, math.pi, 97), gaussian_filter(np.random.RandomState(seed).rand(97 * 3)[:97].repeat(1), 5, mode="wrap") * 4 - 2)) * .8) + (fbm(38, seed) - .5) * 22; q = r - D(x, z); land = sm(-20, rim, q); g = mix(-17, top, land) + (fbm(46, seed + 3) - .5) * 9 * sm(4, 30, q); return q, g
POI = []
def poi(id, name, x, z, r, flat, y=None):
    global h
    POI.append(dict(id=id, name=name, x=x, z=z, r=r, flat=flat))
    if y is not None: h = mix(h, y, sm(flat + 16, flat, D(x, z)))
def lay(q, g, extra=None): # drop an island into the sea
    global h
    k = sm(-26, -14, q); h = np.maximum(h, mix(-18, g, k))
free_extra = []; pr = lambda k, v: PL.__setitem__(k, np.maximum(PL[k], v))
beach = lambda q, w=1.: sm(4.2, 2.6, h + (fbm(12, 5) - .5) * 1.6) * (q > -24) * w

# ----- Ember Isle: a volcano with its lights still on -----
ex, ez = 575, -520; q, g = isle(ex, ez, 122, 11, 7); lay(q, g); d = D(ex, ez); a = np.arctan2(Z - ez, X - ex); rib = ridge(34, 71); cone = 7 + 92 * np.clip(1 - d / 104, 0, 1) ** 1.5 * (.86 + .24 * rib + .05 * np.cos(a * 7 + 2 * fbm(30, 9))); h = np.where(q > 2, np.maximum(h, mix(h, cone, sm(2, 26, q))), h)
rimy = 74; bowl = np.where(d < 34, rimy - 12 * sm(30, 17, d), 1e3); h = np.where(d < 34, np.minimum(np.maximum(h, rimy - 3 * sm(24, 34, d)), bowl), h); breach = np.exp(-((np.angle(np.exp(1j * (a - 2.2)))) / .16) ** 2) * sm(14, 30, d); h = np.where((d < 100) & (d > 14), h - breach * np.minimum(9, np.maximum(0, h - 8)) * sm(104, 80, d), h)
eq = q; pr("ash", sm(-26, -6, q)); pr("rock", sm(.0, .5, fbm(20, 77) - .35) * .0 * (q > 0)); EMB = (d, a)
h = mix(h, 11, sm(30, 20, D(505, -452)) * (q > 0)); 
poi("ember", "Ember Isle", ex, ez, 128, 0)
# ----- Shiverfin Shelf: a slab of the north that broke off -----
ix, iz = -455, -590; q, g = isle(ix, iz, 118, 23, 11, .32, 9); iq = q; g = np.where(q > 0, np.round(g / 3.4) * 3.4 * .75 + g * .25, g); lay(q, g); lakei = np.hypot((X + 430) / 38, (Z + 620) / 28) + (fbm(20, 4) - .5) * .3; h = mix(h, 6.4, sm(1.25, .95, lakei) * (q > 0)); pr("snow", sm(-3, 3, q)); 
poi("ice", "Shiverfin Shelf", ix, iz, 122, 26, 11)
# ----- Tanglewood: a jungle with a village in the branches -----
jx, jz = -645, -170; q, g = isle(jx, jz, 112, 37, 9); jq = q; lay(q, g + 11 * fbm(52, 88) * sm(10, 50, q)); h += 16 * np.exp(-((X + 690) / 34) ** 2 - ((Z + 215) / 30) ** 2) * (q > 10)
poi("jungle", "Tanglewood", jx, jz, 118, 30, 13)
# ----- Moonfall: something landed here -----
mx, mz = 105, -628; q, g = isle(mx, mz, 100, 41, 8); mq = q; lay(q, g); d = D(mx, mz); rimm = 26 * np.exp(-((d - 60) / 13) ** 2) * (.82 + .36 * ridge(26, 91)); h = np.where(q > 0, h + rimm * sm(0, 14, q), h); h = mix(h, 5 + (fbm(16, 14) - .5) * 1.6, sm(56, 42, d)); pr("ash", sm(74, 58, d + (fbm(14, 2) - .5) * 14) * .9); pr("grove", 0 * d)
gap_ = np.exp(-(np.angle(np.exp(1j * (np.arctan2(Z - mz, X - mx) - 1.75))) / .17) ** 2) * sm(34, 50, d) * sm(98, 84, d); h = mix(h, 5.6, gap_ * (q > 0)); h = mix(h, 27, sm(17, 10, D(56, -668))) 
poi("crater", "Moonfall Crater", mx, mz, 108, 40)
# ----- Thunder Speedway: flat, loud and full of tyres -----
sx, sz = 640, 90; q, g = isle(sx, sz, 124, 53, 6, .16); sq = q; lay(q, g); h = np.where(q > 8, mix(h, 6, sm(8, 26, q)), h); pr("dirt", 0 * q)
poi("speedway", "Thunder Speedway", sx, sz, 128, 0)
# ----- Saltbone Cay: where the ships end up -----
cx, cz = 575, 520; q, g = isle(cx, cz, 98, 67, 6, .34); cq = q; lay(q, g); h += 20 * np.exp(-((X - 610) / 26) ** 2 - ((Z - 552) / 22) ** 2) * (q > 6); cove = np.hypot((X - 548) / 26, (Z - 560) / 30); h = mix(h, -4, sm(1.1, .7, cove))
poi("cay", "Saltbone Cay", cx, cz, 106, 16, 6)
# ----- Coral Crown: a ring of sand round a warm lagoon -----
rx, rz = 90, 635; d = D(rx, rz) + (fbm(40, 15) - .5) * 26; rq = 26 - np.abs(d - 74); a = np.arctan2(Z - rz, X - rx); br_ = np.exp(-(np.angle(np.exp(1j * (a + 1.75))) / .2) ** 2) + np.exp(-(np.angle(np.exp(1j * (a - .5))) / .14) ** 2); rq = rq - 44 * br_; g = mix(-17, 4.6, sm(-16, 14, rq)) + (fbm(30, 19) - .5) * 2.4; lay(rq, g); h = np.where(d < 74, np.maximum(h, mix(-4.2, -2.2, fbm(18, 3))), h); CORAL = d
poi("coral", "Coral Crown", rx, rz, 112, 0)
# ----- Cloudbreak: a small green isle, and the rest of it up in the air -----
kx, kz = -560, 500; q, g = isle(kx, kz, 62, 79, 7, .2); kq = q; lay(q, g)
poi("cloud", "Cloudbreak", kx, kz, 118, 18, 8)
# stepping stones: somewhere to rest on the way over
for x, z, r, s in ((-545, -20, 22, 3), (-520, -330, 26, 5), (330, -560, 24, 7), (-190, -560, 22, 9), (545, 300, 24, 12), (330, 560, 26, 14), (-190, 560, 24, 17), (-470, 250, 20, 19)): q, g = isle(x, z, r, s, 5, .25, 16); lay(q, g); free_extra.append((x, z, r))

# ---------- roads and trails ----------
def spline(p, n=14):
    p = [np.array(v, float) for v in p]; o = []
    for i in range(len(p) - 1):
        a_, b_, c_, e_ = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for j in range(n): t = j / n; o.append(.5 * (2 * b_ + (c_ - a_) * t + (2 * a_ - 5 * b_ + 4 * c_ - e_) * t * t + (3 * b_ - a_ - 3 * c_ + e_) * t ** 3))
    return np.array(o + [p[-1]])
def even(p, st): ln = np.array(p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(ln, axis=0).T))]; m = max(2, int(round(s[-1] / st)) + 1); t = np.linspace(0, s[-1], m); return np.stack([np.interp(t, s, ln[:, 0]), np.interp(t, s, ln[:, 1])], 1)
TRACK = [(588, 40), (622, 22), (668, 18), (708, 34), (724, 72), (704, 104), (668, 98), (646, 112), (664, 140), (652, 170), (612, 172), (586, 146), (570, 100), (574, 62), (588, 40)]
ROADS = [[(366, -34), (392, 24), (424, 60), (470, 84), (520, 92), (571, 92)], TRACK]
TRAILS = [[(500, -440), (522, -456), (534, -486), (520, -520), (538, -556), (572, -572), (606, -556), (612, -528), (598, -508)], [(-384, -520), (-420, -552), (-455, -586)], [(-560, -120), (-596, -140), (-636, -166)], [(92, -528), (90, -560), (92, -600)], [(520, 470), (548, 492), (572, 516)], [(-512, 462), (-536, 482), (-556, 498)]]
nr = []; dist_road = np.full((N, N), 1e3, np.float32); dist_trail = dist_road.copy()
def near(p): m = np.ones((N, N), bool); s = even(p, .7); i = np.clip(np.round((s + H) / 2).astype(int), 0, N - 1); m[i[:, 1], i[:, 0]] = False; return distance_transform_edt(m) * 2, i, s
for kind, L in [("road", l) for l in ROADS] + [("trail", l) for l in TRAILS]:
    s = even(spline(L), 3); dst, i, fine = near(s); (dist_road if kind == "road" else dist_trail)[:] = np.minimum(dist_road if kind == "road" else dist_trail, dst); nr.append(dict(k=kind, p=[[round(float(a_), 2), round(float(b_), 2)] for a_, b_ in s]))
    ys = gaussian_filter(np.maximum(h[i[:, 1], i[:, 0]], 0), 26 if kind == "road" else 12, mode="nearest"); m = np.ones((N, N), bool); m[i[:, 1], i[:, 0]] = False; di, (r_, c_) = distance_transform_edt(m, return_indices=True); lut = np.zeros((N, N), np.float32); lut[i[:, 1], i[:, 0]] = ys; prof = lut[r_, c_]; old_ = np.maximum(np.abs(X), np.abs(Z)) < 500; k = sm(15, 5, di * 2) * (h > 1.6) * (prof > 2.4); k = np.where(old_ & (np.hypot(X, Z) < 455), 0, k); h = mix(h, prof, k)
h = h.astype(np.float32)

# ---------- twelve more homesteads, on the new islands ----------
homes = [list(v) for v in J["homes"]]; gz, gx = np.gradient(gaussian_filter(h, 2), 2); slope = np.hypot(gx, gz); wetd = distance_transform_edt(h > 1.4) * 2; at = lambda x, z: (int((z + H) // 2), int((x + H) // 2)); cand = [(x, z) for x in range(-740, 741, 6) for z in range(-740, 741, 6) if max(abs(x), abs(z)) > 470]; rs.shuffle(cand)
KEEP = dict(ember=70, ice=44, jungle=44, crater=86, speedway=96, cay=34, coral=0, cloud=34); per = {}
for gap in (52, 40, 30):
    for x, z in cand:
        j, i = at(x, z); p = min(POI, key=lambda p: math.hypot(p["x"] - x, p["z"] - z) / p["r"])
        if len(homes) >= 76 or per.get(p["id"], 0) >= 3 or math.hypot(p["x"] - x, p["z"] - z) > p["r"] * 1.15 or math.hypot(p["x"] - x, p["z"] - z) < KEEP[p["id"]] or wetd[j, i] < 17 or slope[j, i] > .5 or h[j, i] > 30 or dist_road[j, i] < 18 or dist_trail[j, i] < 16 or any(max(abs(x - a_[0]), abs(z - a_[1])) < gap for a_ in homes) or (p["id"] == "cay" and cove[j, i] < 1.7): continue
        y = int(round(float(np.median(h[j - 5:j + 6, i - 5:i + 6])))); y = max(y, 3); dd = np.hypot(np.maximum(0, np.abs(X - x) - 11.6), np.maximum(0, np.abs(Z - z) - 11.6)); h = mix(h, y, sm(11, 0, dd)); homes.append([x, z, y]); per[p["id"]] = per.get(p["id"], 0) + 1
print("homes", len(homes), per)

# ---------- what the ground is made of ----------
gz, gx = np.gradient(h, 2); slope = np.hypot(gx, gz); nz = fbm(18, 130); newland = (h > -1) & (np.maximum(np.abs(X), np.abs(Z)) > 440) & (np.hypot(X, Z) > 455) & ~OLDLAND; ash = PL["ash"]
pr("sand", sm(3.9, 2.7, h + (nz - .5) * 1.4) * (1 - PL["snow"]) * newland); pr("sand", sm(0, 4, rq) * .9 * sm(5.6, 4.6, h)); pr("rock", sm(.8, 1.2, slope + (nz - .5) * .3) * newland * (1 - PL["snow"] * .4)); pr("dirt", np.maximum(sm(3.2, 1.8, dist_trail + (nz - .5) * 2), 0) * newland); pr("dirt", sm(16, 8, D(sx + 8, sz + 6) - 78 + (nz - .5) * 24) * sm(.5, .62, fbm(30, 44)) * .85); pr("desert", 0 * h)
sandk = sm(-6, 4, cq) * sm(7, 4.6, h + (nz - .5) * 3); pr("sand", sandk * newland); PL["sand"] *= 1 - ash * .0
pr("green", np.clip(1 - PL["snow"] - PL["rock"] * 1.2 - PL["sand"] - PL["dirt"] - ash * 1.3, 0, 1) * (h > 1.5) * newland)
PL["ash"] = np.where(D(ex, ez) < 200, np.maximum(ash, 0), ash) * 1.
full = np.zeros((12, 768, 768), np.uint8); o2 = off
for k, id in enumerate(order): v = PL.get(id, np.zeros_like(h))[:768, :768]; full[k] = np.round(np.clip(v, 0, 1) * 255)
base = np.round(K0 * 255).astype(np.uint8); inn = np.zeros((768, 768), bool); inn[o2:o2 + 512, o2:o2 + 512] = True; new_ = newland[:768, :768]
for k in range(12): t = np.zeros((768, 768), np.uint8); t[o2:o2 + 512, o2:o2 + 512] = base[k]; full[k] = np.where(inn & ~new_, t, full[k])

# ---------- what grows there ----------
KIND = J["kinds"] ; items = []; taken = {}; free = newland & (h > 1.7) & (dist_road > 8) & (dist_trail > 4.4)
for x, z, y in homes[60:]: free &= ~((np.abs(X - x) < 14) & (np.abs(Z - z) < 14))
for p in POI: free &= D(p["x"], p["z"]) > p["flat"] - 1
free &= ~((D(sx, sz + 6) < 74)); free &= D(56, -668) > 19; free &= D(505, -452) > 16; ZN = {k: v > 0 for k, v in dict(e=eq, i=iq, j=jq, m=mq, s=sq, c=cq, r=rq, k=kq).items()}
def put(kind, n, dens, gap, s0=.85, s1=1.3):
    p = np.clip(dens, 0, 1).astype(np.float64) * free; m = int((p > 0).sum()); c = 0
    if not m: print(kind, 0); return
    w = p.ravel() / p.sum(); pick = rs.choice(N * N, size=min(n * 12, m), replace=False, p=w)
    for i in pick:
        if c >= n: break
        z, x = divmod(int(i), N); x, z = x * 2 - H + rs.rand() * 1.6 - .8, z * 2 - H + rs.rand() * 1.6 - .8; cu, cv = int(x // 6), int(z // 6); r_ = int(gap // 6) + 1
        if any(math.hypot(x - a_, z - b_) < (gap + g2) / 2 for u_ in range(-r_, r_ + 1) for v_ in range(-r_, r_ + 1) for a_, b_, g2 in taken.get((cu + u_, cv + v_), ())): continue
        taken.setdefault((cu, cv), []).append((x, z, gap)); items.append((KIND.index(kind), x, z, s0 + rs.rand() * (s1 - s0), rs.rand())); c += 1
    print(kind, c, end="  ")
G = PL["green"] * (slope < .8); S_ = PL["sand"] * (h > 2.2) * (slope < .5); other = newland & ~ZN["e"] & ~ZN["i"] & ~ZN["j"] & ~ZN["m"] & ~ZN["s"] & ~ZN["c"] & ~ZN["r"] & ~ZN["k"]
put("deadtree", 60, ZN["e"] * (slope < .6) * (h < 40), 10, .8, 1.5); put("boulder", 110, (ZN["e"] * .7 + ZN["m"] * .5 + ZN["i"] * .3) * (slope < 1.3), 10, .7, 2.6); put("crystal", 46, ZN["m"] * sm(70, 40, D(mx, mz)) + ZN["i"] * .12, 9, .7, 1.8); put("snowpine", 90, ZN["i"] * (slope < .7) * sm(.42, .56, fbm(40, 31)), 8, .8, 1.5)
put("palm", 210, (ZN["j"] * G * .5 + S_ * (ZN["c"] + ZN["r"] + other + ZN["k"] * .3) + ZN["j"] * S_), 8, .9, 1.5); put("oak", 120, G * (ZN["j"] * .8 + ZN["k"] + other * .4 + ZN["m"] * .3), 10, 1.0, 1.7); put("fern", 330, G * (ZN["j"] + ZN["k"] * .3), 3.6, .9, 1.9); put("bush", 260, G * (ZN["j"] + ZN["k"] + ZN["c"] * .6 + ZN["s"] * .25 + other * .5), 4.6, .8, 1.6); put("cherry", 26, G * ZN["k"], 9, .9, 1.3); put("birch", 50, G * (ZN["m"] + ZN["s"] * .5), 8, .9, 1.3); put("rock", 160, newland * (slope < 1) * .5, 8, .5, 1.4); put("log", 26, G * ZN["j"], 7); put("stump", 14, G * ZN["s"], 8); put("shroom", 24, G * ZN["j"], 11, .5, 1.1); print()

# ---------- write it down ----------
br = lambda n, d_: (open(f"{OUT}/{n}.br", "wb").write(brotli.compress(d_, quality=11, lgwin=22)), print(n, len(d_), os.path.getsize(f"{OUT}/{n}.br")))
q16 = np.round((h + 20) * 300).clip(0, 65535).astype(np.int64)
q0 = np.round((old + 20) * 300).astype(np.int64); keep = np.maximum(np.abs(X), np.abs(Z))[off:off + n0, off:off + n0] <= 436; q16[off:off + n0, off:off + n0] = np.where(keep | ((old > -3) & (np.maximum(np.abs(X), np.abs(Z))[off:off + n0, off:off + n0] < 506)), q0, q16[off:off + n0, off:off + n0])
dx = np.diff(q16, axis=1, prepend=0); dx[1:, 0] = np.diff(q16[:, 0]); w = (dx & 65535).astype(np.uint16); br("height.bin", (w & 255).astype(np.uint8).tobytes() + (w >> 8).astype(np.uint8).tobytes()); br("ground.bin", full.tobytes())
it = np.array([(k, round(x * 32), round(z * 32), round(s * 1000), int(a_ * 65535) - 32768) for k, x, z, s, a_ in items], np.int16).T; br("things.bin", np.concatenate([th, it], 1).astype(np.int16).tobytes())
J.update(half=H, places=J["places"] + POI, homes=[list(map(int, v)) for v in homes], roads=J["roads"] + nr, count=th.shape[1] + it.shape[1]); json.dump(J, open(f"{OUT}/island.json", "w"), separators=(",", ":"))
import cv2
c = np.zeros((N, N, 3), np.float32); c[:] = (70, 165, 105)
for v, col in ((PL["sand"], (150, 215, 240)), (PL["rock"], (120, 125, 130)), (PL["dirt"], (90, 140, 180)), (PL["snow"], (252, 248, 244)), (PL["ash"], (62, 52, 58))): c = c * (1 - v[..., None]) + np.array(col, np.float32) * v[..., None]
f12 = full.astype(np.float32) / 255
for k, col in ((0, (150, 215, 240)), (1, (120, 125, 130)), (2, (252, 248, 244)), (3, (90, 140, 180)), (4, (90, 150, 220)), (5, (120, 110, 70)), (6, (170, 150, 190)), (8, (175, 180, 185)), (9, (70, 175, 170))): v = np.pad(f12[k], ((0, 1), (0, 1))); c = c * (1 - v[..., None]) + np.array(col, np.float32) * v[..., None]
hq = q16 / 300 - 20; gz, gx = np.gradient(hq, 2); c *= np.clip(1 - (gx * .5 + gz * .7), .4, 1.45)[..., None]; c[dist_road < 3.6] = (90, 88, 86); W = hq < 0; c[W] = np.stack([205 + hq[W] * 5, 160 + hq[W] * 6, 60 + hq[W] * 3], 1).clip(20, 255); s = 1300 / N; c = cv2.resize(c.clip(0, 255).astype(np.uint8), (1300, 1300)); P = lambda x, z: (int((x + H) / 2 * s), int((z + H) / 2 * s))
for k, x, z, sc, a_ in items: cv2.circle(c, P(x, z), 2, (40, 90, 40), -1)
for x, z, y in homes: cv2.rectangle(c, P(x - 10, z - 10), P(x + 10, z + 10), (40, 90, 255), 1)
for p in J["places"]: cv2.putText(c, p["name"], (P(p["x"], p["z"])[0] - 50, P(p["x"], p["z"])[1]), 0, .5, (0, 0, 0), 3); cv2.putText(c, p["name"], (P(p["x"], p["z"])[0] - 50, P(p["x"], p["z"])[1]), 0, .5, (255, 255, 255), 1)
cv2.imwrite("/tmp/town/map2.jpg", c, [1, 88]); np.save("/tmp/town/h2.npy", hq)
