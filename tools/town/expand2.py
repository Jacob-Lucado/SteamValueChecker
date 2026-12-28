# Five more islands in the gaps between the others. Reads the second bake (tools/town/base2) and only ever adds:
# everything already on the map keeps its place and its number. Run: python3 expand2.py
import numpy as np, json, os, brotli, math
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = HERE + "/base2"; OUT = HERE + "/../../public/town/world"
J = json.load(open(BASE + "/island.json")); rd = lambda n: np.frombuffer(brotli.decompress(open(f"{BASE}/{n}.br", "rb").read()), np.uint8)
H = 768; N = H + 1; b = rd("height.bin"); u = (b[:N * N].astype(np.int64) | (b[N * N:].astype(np.int64) << 8)).reshape(N, N).copy(); u[:, 0] = np.cumsum(u[:, 0]); q0 = np.cumsum(u, axis=1) & 65535; h0 = (q0 / 300. - 20.).astype(np.float32); h = h0.copy()
K = rd("ground.bin").reshape(12, 768, 768).copy(); th = np.frombuffer(brotli.decompress(open(BASE + "/things.bin.br", "rb").read()), np.int16).reshape(5, -1).copy()
ax = (np.arange(N) * 2 - H).astype(np.float32); X, Z = np.meshgrid(ax, ax); rs = np.random.RandomState(77); D = lambda x, z: np.hypot(X - x, Z - z)
def noise(cell, seed): r = np.random.RandomState(seed); n = int(2 * H / cell) + 5; g = r.rand(n, n).astype(np.float32); co = np.arange(N) * 2 / cell + 1; return map_coordinates(g, np.meshgrid(co, co, indexing="ij"), order=3, mode="nearest")
def fbm(cell, seed, o=4): return sum(noise(max(2.5, cell / 2 ** i), seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1)); mix = lambda a, b, k: a + (b - a) * k
PL = {k: np.zeros((N, N), np.float32) for k in "sand rock snow dirt desert grove pink green pave gold coast ash".split()}; order = list(PL); pr = lambda k, v: PL.__setitem__(k, np.maximum(PL[k], v))
new = np.zeros((N, N), bool); POI = []; ISL = {}
def isle(id, name, x, z, R, r, flat, y, seed, top, wob=.2, rim=22):
    global h, new
    a = np.arctan2(Z - z, X - x); w = np.interp(a, np.linspace(-math.pi, math.pi, 97), gaussian_filter(np.random.RandomState(seed).rand(97), 5, mode="wrap") * 4 - 2); q = R * (1 + wob * w * .8) + (fbm(38, seed) - .5) * 20 - D(x, z); g = mix(-17, top, sm(-20, rim, q)) + (fbm(46, seed + 3) - .5) * 7 * sm(4, 30, q); k = sm(-26, -14, q); h = np.maximum(h, mix(-18, g, k)); h = mix(h, y, sm(flat + 15, flat, D(x, z)) * (q > -4)); new |= q > -30; POI.append(dict(id=id, name=name, x=x, z=z, r=r, flat=flat)); ISL[id] = q; return q
q = isle("golf", "Putter's Cove", 330, 590, 96, 106, 60, 5, 141, 6)
q = isle("castle", "Kingsreach", -250, 590, 100, 108, 66, 4.6, 157, 7); d = np.maximum(np.abs(X + 250), np.abs(Z - 594)); moat = sm(5.4, 2.6, np.abs(d - 47)); h = mix(h, -3.2, moat); pr("dirt", sm(8.5, 6, np.abs(d - 47)) * .8)
q = isle("graves", "Hollow Rest", -165, -600, 78, 90, 44, 7, 163, 7, .26); h += 5 * np.exp(-((X + 165) / 24) ** 2 - ((Z + 632) / 14) ** 2)
q = isle("maple", "Maple Row", 330, -590, 92, 100, 62, 6, 171, 7)
q = isle("camp", "Castaway Camp", -580, 190, 72, 84, 34, 5.4, 183, 7, .3)
POI.append(dict(id="arena", name="The Grindstone", x=380, z=244, r=46, flat=33))  # on ground that was already flat
for x, z, r in ((330, 560, 26), (-190, 560, 24), (-190, -560, 22), (330, -560, 24)): pass

# ----- streets and trails -----
def spline(p, n=14):
    p = [np.array(v, float) for v in p]; o = []
    for i in range(len(p) - 1):
        a_, b_, c_, e_ = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for j in range(n): t = j / n; o.append(.5 * (2 * b_ + (c_ - a_) * t + (2 * a_ - 5 * b_ + 4 * c_ - e_) * t * t + (3 * b_ - a_ - 3 * c_ + e_) * t ** 3))
    return np.array(o + [p[-1]])
def even(p, st): ln = np.array(p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(ln, axis=0).T))]; m = max(2, int(round(s[-1] / st)) + 1); t = np.linspace(0, s[-1], m); return np.stack([np.interp(t, s, ln[:, 0]), np.interp(t, s, ln[:, 1])], 1)
nr = []; dist = np.full((N, N), 1e3, np.float32); W = lambda p: [(330 + a, -590 + b) for a, b in p]
LANES = [("road", W([(-44, -24), (-38, -40), (-18, -44), (18, -44), (38, -40), (44, -20), (44, 20), (38, 40), (18, 44), (-18, 44), (-38, 40), (-44, 24), (-44, 0), (-44, -24)])), ("road", W([(-44, 0), (0, 0), (44, 0)])), ("trail", [(-250, 512), (-250, 530), (-250, 546)]), ("trail", [(-122, -560), (-140, -574), (-165, -584)]), ("trail", [(-532, 204), (-556, 196), (-576, 190)]), ("trail", [(330, 512), (330, 528), (330, 540)])]
for kind, L in LANES:
    s = even(spline(L) if len(L) > 3 or kind == "trail" else L, 3); f = even(s, .7); i = np.clip(np.round((f + H) / 2).astype(int), 0, N - 1); m = np.ones((N, N), bool); m[i[:, 1], i[:, 0]] = False; dd = distance_transform_edt(m) * 2; dist = np.minimum(dist, dd + (0 if kind == "road" else 2.5)); nr.append(dict(k=kind, p=[[round(float(a_), 2), round(float(b_), 2)] for a_, b_ in s]))
    if kind == "trail": pr("dirt", sm(3.4, 1.6, dd))

# ----- what the ground is made of -----
gz, gx = np.gradient(h, 2); slope = np.hypot(gx, gz); nz = fbm(18, 230); land = new & (h > -1); gr = ISL["graves"] > -20
pr("sand", sm(3.9, 2.7, h + (nz - .5) * 1.4) * land); pr("rock", sm(.8, 1.2, slope + (nz - .5) * .3) * land); pr("ash", sm(.42, .6, fbm(26, 301)) * .55 * gr * sm(3, 5, h)); pr("grove", .8 * gr * sm(3, 5, h)); pr("sand", sm(-4, 6, ISL["camp"]) * sm(7, 5, h + (fbm(30, 311) - .5) * 5) * .9); pr("dirt", sm(27, 24, np.maximum(np.abs(X + 250), np.abs(Z - 594))) * .75 * (ISL["castle"] > 0))
pr("green", np.clip(1 - PL["rock"] * 1.2 - PL["sand"] - PL["dirt"] - PL["ash"] * 1.3 - PL["grove"], 0, 1) * (h > 1.5) * land)
nw = new[:768, :768] & (h[:768, :768] > -8)
for k, id in enumerate(order): v = np.round(np.clip(PL[id][:768, :768], 0, 1) * 255).astype(np.uint8); K[k] = np.where(nw, v, K[k])

# ----- what grows there: old things in the way move to the new woods, the rest is new -----
KIND = J["kinds"]; free = land & (h > 1.7) & (dist > 9) & (slope < .8); flat = np.zeros((N, N), bool)
for p in POI: flat |= D(p["x"], p["z"]) < p["flat"] + 3
free &= ~flat; items = []; taken = {}
def spot(dens, gap, tries=4000):
    p = np.clip(dens, 0, 1).astype(np.float64) * free
    if p.sum() <= 0: return None
    for i in rs.choice(N * N, size=tries, p=p.ravel() / p.sum()):
        z, x = divmod(int(i), N); x, z = x * 2 - H + rs.rand() * 1.6 - .8, z * 2 - H + rs.rand() * 1.6 - .8; cu, cv = int(x // 6), int(z // 6); r_ = int(gap // 6) + 1
        if any(math.hypot(x - a_, z - b_) < (gap + g2) / 2 for u_ in range(-r_, r_ + 1) for v_ in range(-r_, r_ + 1) for a_, b_, g2 in taken.get((cu + u_, cv + v_), ())): continue
        taken.setdefault((cu, cv), []).append((x, z, gap)); return x, z
moved = 0
for i in range(th.shape[1]):
    x, z = th[1, i] / 32, th[2, i] / 32
    for p in POI:
        if math.hypot(x - p["x"], z - p["z"]) < p["r"]:
            s = spot((ISL[p["id"]] > 6).astype(float), 8); th[1, i], th[2, i] = round(s[0] * 32), round(s[1] * 32); moved += 1; break
print("moved", moved)
def put(kind, n, dens, gap, s0=.85, s1=1.3):
    c = 0
    for _ in range(n):
        s = spot(dens, gap, 60)
        if s: items.append((KIND.index(kind), *s, s0 + rs.rand() * (s1 - s0), rs.rand())); c += 1
    print(kind, c, end="  ")
I_ = {k: (v > 3).astype(float) for k, v in ISL.items()}; G = 1 - np.clip(PL["sand"], 0, 1); S_ = PL["sand"] * (h > 2.2)
put("palm", 60, S_ * (I_["golf"] + I_["camp"]), 8, .9, 1.5); put("oak", 44, G * (I_["golf"] + I_["castle"]), 10, 1, 1.6); put("autumn" if "autumn" in KIND else "oak", 60, G * (I_["maple"] + I_["castle"] * .3), 9, .9, 1.4); put("deadtree", 54, G * I_["graves"], 9, .8, 1.5); put("pine", 40, G * (I_["castle"] + I_["graves"] * .4), 9, .9, 1.5); put("bush", 110, G * (I_["golf"] + I_["maple"] + I_["castle"] + I_["camp"]), 4.6, .8, 1.5); put("boulder", 34, sum(I_.values()), 10, .7, 2); put("rock", 50, sum(I_.values()), 7, .5, 1.3); put("birch", 26, G * I_["maple"], 8, .9, 1.3); put("fern", 60, G * (I_["graves"] + I_["camp"]), 4, .9, 1.7); put("log", 8, G * I_["camp"], 7); print()

# ----- write it down -----
br = lambda n, d_: (open(f"{OUT}/{n}.br", "wb").write(brotli.compress(d_, quality=11, lgwin=22)), print(n, len(d_), os.path.getsize(f"{OUT}/{n}.br")))
q16 = np.where(new, np.round((h + 20) * 300).clip(0, 65535).astype(np.int64), q0); q16 = np.where((h0 > -1) & ~new, q0, q16); dx = np.diff(q16, axis=1, prepend=0); dx[1:, 0] = np.diff(q16[:, 0]); w = (dx & 65535).astype(np.uint16)
br("height.bin", (w & 255).astype(np.uint8).tobytes() + (w >> 8).astype(np.uint8).tobytes()); br("ground.bin", K.tobytes()); it = np.array([(k, round(x * 32), round(z * 32), round(s * 1000), int(a_ * 65535) - 32768) for k, x, z, s, a_ in items], np.int16).T
br("things.bin", np.concatenate([th, it], 1).astype(np.int16).tobytes()); J.update(places=J["places"] + POI, roads=J["roads"] + nr, count=th.shape[1] + it.shape[1]); json.dump(J, open(f"{OUT}/island.json", "w"), separators=(",", ":"))
