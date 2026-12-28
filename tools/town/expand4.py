# The fourth pass: a ring road round the plaza and another round Neon Heights, every road joined to the next, the ground for the
# horror island and its causeway, and the mouths of the two road tunnels. Reads tools/town/base4. Homes and trees keep their numbers. Run: python3 expand4.py
import numpy as np, json, os, brotli, math, heapq, sys
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt, map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = HERE + "/base4"; OUT = HERE + "/../../public/town/world"
J = json.load(open(BASE + "/island.json")); rd = lambda n: np.frombuffer(brotli.decompress(open(f"{BASE}/{n}.br", "rb").read()), np.uint8)
H = 768; N = H + 1; b = rd("height.bin"); u = (b[:N * N].astype(np.int64) | (b[N * N:].astype(np.int64) << 8)).reshape(N, N).copy(); u[:, 0] = np.cumsum(u[:, 0]); q0 = np.cumsum(u, axis=1) & 65535; h0 = (q0 / 300. - 20.).astype(np.float32); h = h0.copy()
K = rd("ground.bin").reshape(12, 768, 768).copy(); th = np.frombuffer(brotli.decompress(open(BASE + "/things.bin.br", "rb").read()), np.int16).reshape(5, -1).copy()
ax = (np.arange(N) * 2 - H).astype(np.float32); X, Z = np.meshgrid(ax, ax); rs = np.random.RandomState(404); D = lambda x, z: np.hypot(X - x, Z - z)
def noise(cell, seed): r = np.random.RandomState(seed); n = int(2 * H / cell) + 5; g = r.rand(n, n).astype(np.float32); co = np.arange(N) * 2 / cell + 1; return map_coordinates(g, np.meshgrid(co, co, indexing="ij"), order=3, mode="nearest")
def fbm(cell, seed, o=4): return sum(noise(max(2.5, cell / 2 ** i), seed + i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1)); mix = lambda a, b, k: a + (b - a) * k; at = lambda A, x, z: map_coordinates(A, [(np.asarray(z) + H) / 2, (np.asarray(x) + H) / 2], order=1, mode="nearest"); one = lambda A, x, z: float(at(A, [x], [z])[0])
order = "sand rock snow dirt desert grove pink green pave gold coast ash".split(); PL = {k: np.zeros((N, N), np.float32) for k in order}; pr = lambda k, v: PL.__setitem__(k, np.maximum(PL[k], v))
BUILT = json.load(open(BASE + "/built.json")); homes = J["homes"]; PLACE = {p["id"]: p for p in J["places"]}

# ----- Dreadmoor: black sand, dead ground, a hill for the house, a bog and a graveyard slope -----
MX, MZ = -384, -368; a = np.arctan2(Z - MZ, X - MX); w = np.interp(a, np.linspace(-math.pi, math.pi, 97), gaussian_filter(np.random.RandomState(666).rand(97), 4, mode="wrap") * 4 - 2)
q = 82 * (1 + .2 * w * .8) + (fbm(30, 661) - .5) * 24 - D(MX, MZ); g = mix(-17, 6.4, sm(-20, 20, q)) + (fbm(34, 664) - .5) * 9 * sm(4, 26, q); g = mix(g, 17, sm(30, 14, D(MX + 6, MZ - 34)) * (q > 0)); g = mix(g, 5.6, sm(40, 26, D(MX - 4, MZ + 26)) * (q > -4)); path_ = mix(6.2, 17, sm(MZ + 20, MZ - 14, Z)); g = mix(g, path_, sm(8, 4.2, np.abs(X - MX - 6)) * (Z > MZ - 18) * (Z < MZ + 24)); bog = sm(17, 9, np.hypot((X - MX + 44) / 1.3, Z - MZ - 4)); g = mix(g, -.5 + fbm(9, 667) * .9, bog * (q > -10))
k = sm(-26, -14, q); h = np.maximum(h, mix(-18, g, k)); moor = q > -26; new = moor.copy(); J["places"].append(dict(id="moor", name="Dreadmoor", x=MX, z=MZ, r=88, flat=0))

# ----- the two plazas get room to breathe: paving out to the ring road, and flat ground under it -----
def ring(cx, cz, r, dips=()):
    out = []
    for i in range(145):
        t = i / 144 * 2 * math.pi; R = r - sum(d * max(0, 1 - abs((t - a_ + math.pi) % (2 * math.pi) - math.pi) / w_) ** 1 * (3 - 2 * max(0, 1 - abs((t - a_ + math.pi) % (2 * math.pi) - math.pi) / w_)) * max(0, 1 - abs((t - a_ + math.pi) % (2 * math.pi) - math.pi) / w_) for a_, w_, d in dips); out.append((cx + math.cos(t) * R, cz + math.sin(t) * R))
    return out
PLAZA = (0, 10); NEON = (226, 24); 
def dips(c, r):      # the road bends in a little wherever somebody's yard comes close
    L = []
    for x, z, *_ in homes:
        a_ = min(((abs_ := math.hypot(px - c[0], pz - c[1])), math.atan2(pz - c[1], px - c[0])) for px in np.linspace(x - 11, x + 11, 12) for pz in np.linspace(z - 11, z + 11, 12))
        if a_[0] < r + 4.6: L.append((a_[1], .42, r + 4.6 - a_[0])); print("dip", x, z, round(r + 4.6 - a_[0], 1))
    return L
R1 = ring(*PLAZA, 74, dips(PLAZA, 74)); R2 = ring(*NEON, 87, dips(NEON, 87))
flat_ = np.zeros((N, N), np.float32)
for (cx, cz), r, y in ((PLAZA, 80, one(h0, 0, 30)), (NEON, 93, one(h0, 226, 40))):
    d = D(cx, cz); hk = np.zeros((N, N), np.float32)
    for x, z, *_ in homes: hk = np.maximum(hk, sm(15, 11.5, np.maximum(np.abs(X - x), np.abs(Z - z))))
    k = sm(r + 16, r, d) * (1 - hk) * (h0 > 1.2); h = mix(h, y, k); flat_ = np.maximum(flat_, k)

# ----- roads: what's there already, cut back to the rings -----
roads = [dict(k=r["k"], p=[list(q) for q in r["p"]]) for r in J["roads"]]
def cut(i, c, r, end):
    p = roads[i]["p"]
    while p and math.hypot(p[0 if end == 0 else -1][0] - c[0], p[0 if end == 0 else -1][1] - c[1]) < r: p.pop(0 if end == 0 else -1)
def meet(i, L, end):
    p = roads[i]["p"]; e = p[0 if end == 0 else -1]; n = min(L, key=lambda q: math.hypot(q[0] - e[0], q[1] - e[1])); (p.insert(0, list(n)) if end == 0 else p.append(list(n)))
for i in (0, 1, 2, 3): cut(i, PLAZA, 76, 0); meet(i, R1, 0)
cut(0, NEON, 89, 1); meet(0, R2, 1); cut(4, NEON, 89, 0); meet(4, R2, 0); cut(5, NEON, 89, 0); meet(5, R2, 0)

for i_, r_ in enumerate(roads):
    if r_["k"] == "trail":
        for c_, rr in ((PLAZA, 77), (NEON, 90)): cut(i_, c_, rr, 0); cut(i_, c_, rr, 1)

# ----- finding a way: across land where it can, over water where it must, never through a building or a yard -----
C = 4; n = int(2 * H / C); cx_ = np.arange(n) * C - H; GX, GZ = np.meshgrid(cx_, cx_); bad = np.zeros((n, n), np.float32); hh = at(h, GX.ravel(), GZ.ravel()).reshape(n, n); wet = hh < 1.6
for x, z, r, m in BUILT: r_ = min(r, 15) if m not in ("pit",) else 26; bad = np.maximum(bad, (np.hypot(GX - x, GZ - z) < r_ * .8 + 6.4) * 1.)
for x, z, *_ in homes: bad = np.maximum(bad, (np.maximum(np.abs(GX - x), np.abs(GZ - z)) < 17.5) * 1.)
bad[(np.hypot(GX - 0, GZ - 10) < 70) | (np.hypot(GX - 226, GZ - 24) < 80)] = 1; bad[np.hypot((GX - 96) / 1.05, GZ - 198) < 58] = 1
def way(a_, b_, water=2.2, block=()):
    s = tuple(int(round((v + H) / C)) for v in (a_[1], a_[0])); t = tuple(int(round((v + H) / C)) for v in (b_[1], b_[0])); best = {s: 0.}; was = {}; Q = [(0., s)]
    while Q:
        d, c = heapq.heappop(Q)
        if c == t: break
        if d > best[c] + 1e-6: continue
        for i in (-2, -1, 0, 1, 2):
            for j in (-2, -1, 0, 1, 2):
                if max(abs(i), abs(j)) == 2 and min(abs(i), abs(j)) != 1 or (i == 0 and j == 0): continue
                e = (c[0] + i, c[1] + j)
                if not (0 <= e[0] < n and 0 <= e[1] < n): continue
                l = math.hypot(i, j) * C; near = min(math.hypot(e[0] - s[0], e[1] - s[1]), math.hypot(e[0] - t[0], e[1] - t[1])) * C; cost = l * (1 + (water if wet[e] else 0) + (min(14, abs(hh[e] - hh[c]) / l * 26) if not wet[e] and not wet[c] else 0) + (60 if bad[e] and near > 9 else 0))
                if d + cost < best.get(e, 1e18): best[e] = d + cost; was[e] = c; heapq.heappush(Q, (d + cost, e))
    L = [t]
    while L[-1] != s: L.append(was[L[-1]])
    L = [(c[1] * C - H, c[0] * C - H) for c in L[::-1]]; L[0] = tuple(a_); L[-1] = tuple(b_); over = sum(bad[int(round((z + H) / C)), int(round((x + H) / C))] > 0 for x, z in L[3:-3]); return L, over
def even(p, st): ln = np.array(p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(ln, axis=0).T))]; m = max(2, int(round(s[-1] / st)) + 1); t = np.linspace(0, s[-1], m); return np.stack([np.interp(t, s, ln[:, 0]), np.interp(t, s, ln[:, 1])], 1)
def smooth(L, s=4.2): p = even(L, 2); a_, z_ = p[0].copy(), p[-1].copy(); q = np.stack([gaussian_filter1d(p[:, i], s, mode="nearest") for i in (0, 1)], 1); e = np.minimum(1, np.minimum(np.arange(len(p)), np.arange(len(p))[::-1]) / 8)[:, None]; q = p * (1 - e) + q * e; q[0], q[-1] = a_, z_; return q
E = lambda i, e: tuple(roads[i]["p"][0 if e == 0 else -1]); near_ = lambda i, x, z: tuple(min(roads[i]["p"], key=lambda q: math.hypot(q[0] - x, q[1] - z)))
JOIN = [("farm", E(1, 1), E(34, 0)), ("mesa", E(5, 1), E(6, 1)), ("mesa2", E(6, 1), E(32, 0)), ("mesa3", E(6, 1), E(33, 0)), ("grindstone", E(32, 1), E(31, 1)), ("lodge to ruins", E(3, 1), E(56, 0)), ("ruins", E(56, 0), E(55, 0)), ("ruins to farm", E(55, 0), E(1, 1)), ("graves", E(36, 1), E(37, 0)), ("shelf", E(37, 1), E(38, 0)), ("jungle", E(39, 1), E(56, 1)), ("jungle2", E(56, 1), E(40, 0)), ("camp", E(40, 1), E(55, 1)), ("camp2", E(40, 1), E(41, 0)), ("mill", E(41, 1), E(42, 0)), ("cloud", E(42, 1), E(43, 0)), ("castle", E(43, 1), E(44, 0)), ("castle2", E(44, 0), E(45, 0)), ("coral", E(45, 1), E(46, 0)), ("golf", E(46, 1), E(47, 0)), ("golf2", E(47, 0), E(48, 0)), ("cay", E(48, 1), E(49, 0)), ("court", E(49, 1), E(50, 0)), ("speedway", E(50, 1), near_(17, *E(50, 1))), ("speedway2", E(51, 0), near_(17, *E(51, 0))), ("speedway3", E(16, 1), near_(17, *E(16, 1))), ("ember", E(52, 1), E(53, 0)),
    ("boards", E(33, 1), near_(2, *E(33, 1))), ("beach", E(34, 1), E(33, 1)), ("grove", (232, -176), near_(30, 344, -190)), ("grove2", (232, -176), min(R2, key=lambda q: math.hypot(q[0] - 214, q[1] + 63))), ("moor", near_(62, -620, -396), (MX - 62, MZ - 8)), ("moor2", (MX + 52, MZ + 34), near_(3, -120, -165)), ("harbor", E(4, 1), E(16, 0))]
lines = [("plaza", R1), ("neon", R2)]
for name, a_, b_ in JOIN:
    if math.hypot(a_[0] - b_[0], a_[1] - b_[1]) < 5: continue
    L, over = way(a_, b_); s = smooth(L); lines.append((name, [tuple(v) for v in s])); print(f"{name}: {np.hypot(*np.diff(s, axis=0).T).sum():.0f} m", f"THROUGH {over}" if over else "")
    if "-dry" not in sys.argv: pass

# ----- the ground under them -----
keep = np.zeros((N, N), np.float32); dist = np.full((N, N), 1e3, np.float32)
for x, z, *_ in homes: keep = np.maximum(keep, sm(14, 11.5, np.maximum(np.abs(X - x), np.abs(Z - z))))
for r in roads:
    m = np.ones((N, N), bool)
    for a_, b_ in zip(r["p"], r["p"][1:]):
        for t in np.linspace(0, 1, 4): m[int(round((a_[1] + (b_[1] - a_[1]) * t + H) / 2)), int(round((a_[0] + (b_[0] - a_[0]) * t + H) / 2))] = False
    dd = distance_transform_edt(m) * 2; dist = np.minimum(dist, dd + (0 if r["k"] == "road" else 2.5)); keep = np.maximum(keep, sm(7, 3.4, dd) * .92 if r["k"] == "road" else 0)
for name, L in lines:
    s = even(L, 3); f = even(s, 1); W = 5.6; y = at(h, f[:, 0], f[:, 1]); wet_ = y < -1.2; g = np.where(wet_, np.nan, np.maximum(y, 2.9)); ok = ~np.isnan(g); ok[[0, -1]] = True; g = np.where(np.isnan(g), 2.9, g); g = np.interp(np.arange(len(g)), np.nonzero(ok)[0], g[ok]); loop = name in ("plaza", "neon")
    if not loop:
        base = g.copy(); g = gaussian_filter1d(g, 20, mode="nearest")
        for _ in range(3): g = np.minimum(g, np.minimum.accumulate(g + .19 * np.arange(len(g))) - .19 * np.arange(len(g)) + 0) if False else g
        e = np.minimum(1, np.minimum(np.arange(len(g)), np.arange(len(g))[::-1]) / 14); g = mix(np.maximum(y, 2.9), g, e)
    i = np.clip(np.round((f + H) / 2).astype(int), 0, N - 1); m = np.ones((N, N), bool); P_ = np.zeros((N, N), np.float32); w_ = np.zeros((N, N), bool)
    for (cx, cz), gy, we in zip(i, g, wet_): m[cz, cx] = False; P_[cz, cx] = gy; w_[cz, cx] = we
    dd, (iz, ix) = distance_transform_edt(m, return_indices=True); dd = dd * 2; k = sm(W + 10, W, dd) * (~w_[iz, ix]) * (1 - keep); h = mix(h, P_[iz, ix], k); dist = np.minimum(dist, dd); roads.append(dict(k="road", p=[[round(float(a_), 2), round(float(b_), 2)] for a_, b_ in s])); keep = np.maximum(keep, sm(W + 2, W - 1.5, dd) * (~w_[iz, ix]) * .92)

# ----- what it's made of -----
nz = fbm(18, 730); gz, gx = np.gradient(h, 2); slope = np.hypot(gx, gz); land = moor & (h > -1)
pr("ash", np.clip(.55 + fbm(26, 700) * .8, 0, 1) * land); pr("coast", sm(3.4, 2.2, h + (nz - .5)) * land); pr("rock", sm(.7, 1.1, slope + (nz - .5) * .3) * land); pr("dirt", sm(.45, .62, fbm(20, 707)) * .8 * land); pr("grove", bog * land)
for i, id in enumerate(order): v = np.round(np.clip(PL[id][:768, :768], 0, 1) * 255).astype(np.uint8); K[i] = np.where(moor[:768, :768] & (h[:768, :768] > -8), v, K[i])
for (cx, cz), RG in ((PLAZA, R1), (NEON, R2)):
    ang = np.unwrap([math.atan2(v - cz, u - cx) for u, v in RG]); r = np.interp((np.arctan2(Z - cz, X - cx) - ang[0]) % (2 * math.pi), ang - ang[0], [math.hypot(u - cx, v - cz) for u, v in RG])[:768, :768] - 3.4
    p = np.round(sm(r + 1.2, r - 1.2, D(cx, cz)[:768, :768]) * 255).astype(np.uint8); old = K[8].copy(); inside = (D(cx, cz)[:768, :768] < r + 1.5) & (h0[:768, :768] > 1.5); K[8] = np.where(inside, np.maximum(old, p), old)
    for j in (6, 7, 9, 3, 1): K[j] = np.where(inside, (K[j] * (1 - p / 255.)).astype(np.uint8), K[j])
nr = dist[:768, :768] < 6; K[8] = np.where(nr & (np.minimum(D(*PLAZA), D(*NEON) - 10)[:768, :768] > 69), (K[8] * .0).astype(np.uint8) * 0 + np.where(D(632, -215)[:768, :768] < 82, K[8], 0).astype(np.uint8), K[8]) if False else K[8]

# ----- anything standing in the way moves off the road -----
KIND = J["kinds"]; woods = (h > 4) & (slope < .7) & (dist > 10) & (K[7][np.minimum(np.arange(N), 767)][:, np.minimum(np.arange(N), 767)] > 120)
for x, z, *_ in homes: woods &= np.maximum(np.abs(X - x), np.abs(Z - z)) > 15
for x, z, r, _ in BUILT: woods &= D(x, z) > r + 4
for p in J["places"]: woods &= D(p["x"], p["z"]) > (p["flat"] or 6) + 6
woods &= D(*PLAZA) > 90; woods &= D(*NEON) > 100; cells = np.argwhere(woods); moved = 0
for i in range(th.shape[1]):
    x, z = th[1, i] / 32, th[2, i] / 32
    if one(dist, x, z) < 6.6 or D(*PLAZA)[int((z + H) / 2), int((x + H) / 2)] < 80 or D(*NEON)[int((z + H) / 2), int((x + H) / 2)] < 90: c = cells[rs.randint(len(cells))]; th[1, i], th[2, i] = round(((c[1] * 2 - H) + rs.rand() - .5) * 32), round(((c[0] * 2 - H) + rs.rand() - .5) * 32); moved += 1
print("moved", moved)
items = []; taken = []
def put(kind, c, gap, s0, s1, ok):
    n_ = 0; L = np.argwhere(ok)
    for _ in range(c * 14):
        if n_ >= c or not len(L): break
        z, x = L[rs.randint(len(L))]; x, z = x * 2 - H + rs.rand() * 1.6 - .8, z * 2 - H + rs.rand() * 1.6 - .8
        if any(abs(x - a_) + abs(z - b_) < (gap + g_) * .7 for a_, b_, g_ in taken): continue
        taken.append((x, z, gap)); items.append((KIND.index(kind), x, z, s0 + rs.rand() * (s1 - s0), rs.rand())); n_ += 1
    print(kind, n_, end="  ")
M = moor & (h > 2.2) & (slope < .8) & (dist > 8) & (D(MX + 6, MZ - 34) > 22) & (D(MX - 4, MZ + 26) > 24)
put("deadtree", 120, 6, 1, 2.1, M); put("boulder", 26, 9, .7, 1.9, M); put("rock", 40, 6, .5, 1.3, M); put("fern", 30, 4, .7, 1.2, M & (bog > .02)); print()

br = lambda n_, d_: (open(f"{OUT}/{n_}.br", "wb").write(brotli.compress(d_, quality=11, lgwin=22)), print(n_, os.path.getsize(f"{OUT}/{n_}.br")))
q16 = np.where(np.abs(h - h0) > .02, np.round((h + 20) * 300).clip(0, 65535).astype(np.int64), q0); dx = np.diff(q16, axis=1, prepend=0); dx[1:, 0] = np.diff(q16[:, 0]); w = (dx & 65535).astype(np.uint16)
br("height.bin", (w & 255).astype(np.uint8).tobytes() + (w >> 8).astype(np.uint8).tobytes()); br("ground.bin", K.tobytes()); it = np.array([(k, round(x * 32), round(z * 32), round(s * 1000), int(a_ * 65535) - 32768) for k, x, z, s, a_ in items], np.int16).T
br("things.bin", np.concatenate([th, it], 1).astype(np.int16).tobytes()); J.update(roads=roads, count=th.shape[1] + it.shape[1]); json.dump(J, open(f"{OUT}/island.json", "w"), separators=(",", ":"))
