# Hometown's heroes: sculpted heads, hands and hair, clothes that sit on a real body, and the characters you can pick.
# Shapes are blended as distances, so skin and cloth run smoothly over the joints. Run: python3 heroes.py <out file> [names]
import folk; from folk import *
from skimage.measure import marching_cubes
f3 = lambda v: np.array(v, np.float32)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def el(P, c, r):
    q = P - f3(c); r = f3(r if isinstance(r, (tuple, list)) else (r, r, r)); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(P, a, b, r0, r1=None, flat=None):
    a, b = f3(a), f3(b); d = b - a; q = P - a; t = np.clip((q @ d) / float(d @ d), 0, 1); q = q - t[..., None] * d
    if flat is not None: n = f3(flat[0]); n = n / np.linalg.norm(n); q = q + (q @ n)[..., None] * n * (flat[1] - 1)
    return np.linalg.norm(q, axis=-1) - (r0 + ((r0 if r1 is None else r1) - r0) * t)
def path(P, pts, rs, k=.006, flat=None):
    d = None
    for i in range(len(pts) - 1): e = cap(P, pts[i], pts[i + 1], rs[i], rs[i + 1], flat); d = e if d is None else smin(d, e, k)
    return d
def rb(P, c, h, r=.01, rot=None):
    q = P - f3(c)
    if rot is not None: q = q @ np.array(Euler(rot).to_matrix(), np.float32)
    q = np.abs(q) - (f3(h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
flip = lambda P: P * f3((-1, 1, 1))
def sdf(mat, fn, lo, hi, vox=.007, ratio=.35, uv="H", split=(), smooth=None):
    """a shape from its distance function. split: (material, test) pairs that paint part of it another way"""
    ax = [np.arange(a, b + vox, vox, dtype=np.float32) for a, b in zip(lo, hi)]; P = np.stack(np.meshgrid(*ax, indexing="ij"), -1); D = np.concatenate([fn(P[i:i + 24]) for i in range(0, len(P), 24)]); D = np.pad(D, 1, constant_values=.05); v, f, _, _ = marching_cubes(D, 0); v = (v - 1) * vox + f3(lo); f = f[:, ::-1]
    a = v[f]; vol = np.einsum("ij,ij->i", a[:, 0], np.cross(a[:, 1], a[:, 2])).sum(); f = f if vol > 0 else f[:, ::-1]
    me = bpy.data.meshes.new("d"); me.from_pydata(v.tolist(), [], f.tolist()); o = add(me, mat, uv=uv, smooth=smooth, mods=[("SMOOTH", dict(factor=.5, iterations=2)), ("DECIMATE", dict(ratio=ratio))])
    if not split: return o
    PARTS.pop(); me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); fs = [tuple(p.vertices) for p in me.polygons]; c = np.array([v[list(t)].mean(0) for t in fs]); rest = np.ones(len(fs), bool)
    def put(m, q): use, ix = np.unique(np.array([fs[i] for i in np.nonzero(q)[0]]), return_inverse=True); e = bpy.data.meshes.new("d"); e.from_pydata(v[use].tolist(), [], ix.reshape(-1, 3).tolist()); add(e, m, uv=uv, smooth=smooth)
    for m, t in split: q = t(c) & rest; rest &= ~q; q.any() and put(m, q)
    return put(mat, rest)
def thin(mat, d_out, lo, hi, **k): return sdf(mat, d_out, lo, hi, **k)
# where a point of the upper body belongs: the arm takes over from the chest at the shoulder
_w = folk.weights
def weights(co, ch):
    if ch != "U": return _w(co, ch)
    b0, b1, w = _w(co, "T"); p = np.abs(co) * (1, 1, 0) + co * (0, 0, 1); d = EL - SH; L = np.linalg.norm(d); t = (p - SH) @ (d / L); side = np.linalg.norm((p - SH) - np.outer(t, d / L), axis=1); q = (t > -.045) & (side < .12) & (p[:, 1] < 1.52) & (p[:, 0] > .135 + np.clip(1.4 - p[:, 1], 0, 1) * .35)
    for s, k in ((-1, "AL"), (1, "AR")): m = q & (co[:, 0] * s > 0); a, b, c = _w(co[m], k); b0[m], b1[m], w[m] = a, b, c
    return b0, b1, w
folk.weights = weights; EY = f3((.0508, 1.687, -.0972)); ER = .0328; UL, LL = .0182, .0158 # how far the lids open, up and down
LIP, LIPF = M("#f0c4b8", .42, 0, 0, 1), M("#e59a94", .3, 0, 0, 1)
# ================= heads =================
def face(P, fem=0):
    """a big round toy head: full cheeks, no neck to speak of, ears like handles"""
    q = np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1); d = el(q, (0, 1.748, .024), (.129, .132, .146)); d = smin(d, el(q, (0, 1.668, -.002), (.126, .096, .13)), .05); d = smin(d, el(q, (.062, 1.638, -.052), (.058, .046, .058)), .05); d = smin(d, el(q, (0, 1.6, -.05), (.06, .034, .062)), .05)
    e = el(q, (.146, 1.688, .02), (.026, .045, .024)); e = smax(e, -el(q, (.153, 1.69, -.006), (.016, .029, .017)), .008); return smin(d, e, .012)
def front(x, y): # how far forward the face reaches at a spot
    z = np.linspace(-.2, 0, 401, dtype=np.float32); d = face(np.stack([np.full_like(z, x), np.full_like(z, y), z], -1)); return float(z[np.argmax(d < 0)])
EX, EYY = .053, 1.688; EZ = front(EX, EYY); EYE = ((EX, EYY, EZ + .0085), (.0395, .0485, .0165)); TURN = .32
def head_(fem): sdf(SKIN, lambda P: face(P, fem), (-.19, 1.53, -.17), (.19, 1.9, .19), .0042, .24)
def head(): head_(0)
def headf(): head_(1)
def neck(): sdf(SKIN, lambda P: np.maximum(torso(P, -.002), np.abs(P[..., 1] - 1.45) - .07), (-.2, 1.37, -.13), (.2, 1.52, .13), .008, .4, "U")
def dome(m, k, push=0): # an eye, set into the curve of the face
    for s in (-1, 1): sph(m, (0, 0, 0), 1, seg=40); PARTS[-1][0].data.transform(Matrix.Translation((s * EYE[0][0], EYE[0][1], EYE[0][2] - push)) @ Euler((0, -s * TURN, 0)).to_matrix().to_4x4() @ Matrix.Diagonal((*[v * k for v in EYE[1]], 1)))
def eyes(): dome(M("#ffffff", .16, 0, 0, 1), 1)
def lids(): dome(SKIN, 1.03, .001); both(lambda s, k: tube(INK, [(s * (EX + x), EYY - .012 - .011 * (1 - (x / .032) ** 2), EYE[0][2] - .0172 * math.sqrt(max(.05, 1 - (x / .042) ** 2 - .1)) + x * .33 - .001) for x in np.linspace(-.03, .03, 9)], .0028, 6, uv="H"))
def decal(m, pts, r, up=.0055, k=.0028): ys = [p_[1] for p_ in pts]; xs = [p_[0] for p_ in pts]; f2 = lambda q: np.stack([np.abs(q[..., 0]), q[..., 1], np.zeros_like(q[..., 0])], -1); X = max(xs) + max(r) + .01; sdf(m, lambda q: smax(face(q) - up, path(f2(q), [(x, y, 0) for x, y in pts], r, .004), .003), (-X, min(ys) - max(r) - .008, -.18), (X, max(ys) + max(r) + .008, -.03), .003, .4)
def lashes(): pass
def lashesf(): both(lambda s, k: [tube(INK, [(s * (EX + a), EYY + b, front(EX + a, EYY + b) - .006), (s * (EX + a * 1.28 + .004), EYY + b * 1.24, front(min(.1, EX + a * 1.2), EYY + b) - .009)], [.0042, .0008], 7, curve=0, uv="H") for a, b in ((.018, .0425), (.0285, .034), (.036, .023))])
def brow_(fem): decal(P, [(.02, 1.755 + .004 * fem), (.05, 1.764 + .005 * fem), (.083, 1.752 + .004 * fem)], [.0088 - .0035 * fem, .0098 - .004 * fem, .006 - .002 * fem], .0062)
def brows(): brow_(0)
def browsf(): brow_(1)
NZ = front(0, 1.655)
def nose_button(): sdf(SKIN, lambda q: el(q, (0, 1.654, NZ - .004), (.0165, .0135, .0165)), (-.03, 1.63, NZ - .04), (.03, 1.68, NZ + .02), .0026, .5)
def nose_point(): sdf(SKIN, lambda q: cap(q, (0, 1.662, NZ + .004), (0, 1.652, NZ - .03), .0135, .006), (-.03, 1.63, NZ - .05), (.03, 1.69, NZ + .02), .0026, .5)
def nose_wide(): sdf(SKIN, lambda q: smin(el(q, (0, 1.655, NZ - .004), (.017, .0145, .018)), el(ab(q), (.0175, 1.6505, NZ), (.0115, .0095, .0115)), .008), (-.045, 1.63, NZ - .04), (.045, 1.68, NZ + .02), .0026, .5)
def nose_long(): sdf(SKIN, lambda q: path(q, [(0, 1.692, NZ + .006), (0, 1.67, NZ - .008), (0, 1.65, NZ - .016)], [.007, .0105, .0155], .008), (-.03, 1.62, NZ - .05), (.03, 1.71, NZ + .02), .0026, .5)
# ================= the body under everything =================
def torso(P, g=0, arms=True, soft=0):
    q = np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1); d = el(q, (0, 1.325, .004), (.158, .165, .108)); d = smin(d, cap(q, (.052, 1.375, -.045), (.115, 1.385, -.032), .056, .052), .04); d = smin(d, cap(q, (.09, 1.36, .045), (.1, 1.24, .03), .055, .045), .05); d = smin(d, el(q, (0, 1.12, 0), (.122, .16, .086)), .06); d = smin(d, el(q, (0, .965, .004), (.146, .09, .1)), .05); d = smin(d, el(q, (.062, .915, .045), (.078, .075, .07)), .04); d = smin(d, cap(q, (0, 1.485, .024), (.135, 1.418, .008), .034, .036), .04); d = smin(d, cap(q, (0, 1.44, .02), (0, 1.56, .014), .06, .05), .035)
    if arms: d = smin(d, arm(q), .05)
    return d - g
def arm(q, g=0): A, E, W = SH, EL, WR; d = el(q, SH + (.014, -.034, 0), (.05, .058, .05)); d = smin(d, path(q, [A, lerp(A, E, .45) + (0, 0, -.004), E], [.052, .05, .039], .02), .03); d = smin(d, el(q, lerp(A, E, .5) + (0, .0, -.014), (.046, .046, .042)), .03); return smin(d, path(q, [E, lerp(E, W, .3) + (.003, .004, 0), W], [.04, .0445, .029], .02), .02) - g
def leg(q, g=0, sh=1): H, K, N = HP, KN, AN; d = path(q, [H + (0, .02, .008), lerp(H, K, .35) + (.002, 0, -.004), K], [.094, .084, .058], .03); d = smin(d, el(q, K + (0, -.13, .02), (.055, .13, .06)), .03); return smin(d, path(q, [K, N + (0, 0, .004)], [.056, .04], .02), .03) - g
def armt(q): # how far down the arm: 0 shoulder, 1 elbow, 2 wrist
    a = (q - SH.astype(np.float32)) @ f3((EL - SH) / np.linalg.norm(EL - SH)) / np.linalg.norm(EL - SH); b = (q - EL.astype(np.float32)) @ f3((WR - EL) / np.linalg.norm(WR - EL)) / np.linalg.norm(WR - EL); return np.where(b > 0, 1 + b, np.minimum(a, 1))
ab = lambda P: np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1)
def folds(q, amp, y0=None): return amp * (np.sin(q[..., 1] * 118 + np.sin(q[..., 0] * 31) * 1.6 + q[..., 2] * 24) * .6 + np.sin(q[..., 1] * 67 - q[..., 0] * 46 + np.cos(q[..., 2] * 38) * 1.3) * .5)
def top(m, g=.012, y0=.93, sl=.62, neck_=1.49, amp=.0025, vee=0, open_=0, uv="U", vox=.0078, ratio=.3, wide=0, bag=0, split=()):
    """a shirt or coat: over the body by g, down to y0, sleeves to sl (0 shoulder, 1 elbow, 2 wrist)"""
    def f(P):
        q = ab(P); b = torso(q, 0, sl > .02); b = b if y0 > .97 else smin(b, smax(leg(q), q[..., 1] - 1.0, .07), .085); at = armt(q); at = np.where((q[..., 0] < .27) & (q[..., 1] < 1.13), 0, at) if y0 <= .97 else at; low = np.clip((1.2 - q[..., 1]) / .25, 0, 1); d = b - g - bag * np.clip(at, 0, 1) * (q[..., 0] > .2) - wide * low; w = np.clip(1.25 - q[..., 1], 0, .3) / .3 + np.exp(-((at - 1) / .25) ** 2) * (q[..., 0] > .25) + .25; d = d - folds(P, amp) * w; d = smax(d, y0 - q[..., 1], .008); nk = q[..., 1] - neck_ + vee * np.clip(1 - q[..., 0] / .07, 0, 1) * (q[..., 2] < 0); d = smax(d, nk, .006)
        if sl > .02: d = smax(d, np.where(q[..., 0] > .15, (at - sl) * .27, -1), .006)
        else: d = smax(d, (at - .06) * .27 * (q[..., 0] > .12) - 1 * (q[..., 0] <= .12), .006)
        if open_: d = smax(d, -np.maximum(q[..., 0] - open_ * (1 + np.clip(q[..., 1] - 1.15, 0, .3) * 1.4), P[..., 2] + .02), .006)
        return np.maximum(d, -(b - g + .02))
    X = .64 if sl > 1.05 else .45 if sl > .02 else .26; sdf(m, f, (-X, y0 - .02, -.2), (X, min(1.6, neck_ + .02), .2), vox, ratio, uv, split=split)
def legs_(m, g=.014, y1=1.02, y0=.12, amp=.003, tap=0, uv="P", vox=.0085, ratio=.3, bag=0):
    """trousers: one piece round the hips, then each leg on its own bones"""
    hipf = lambda P: np.maximum(smax(smin(torso(P, 0, False), leg(ab(P)), .03) - g - folds(P, amp * .6), np.abs(P[..., 1] - (y1 + .8) / 2) - (y1 - .8) / 2, .006), -9)
    sdf(m, hipf, (-.24, .78, -.17), (.24, y1 + .02, .18), vox, ratio, "P")
    for s, k in ((-1, "L"), (1, "R")):
        def f(P, s=s): q = P * f3((s, 1, 1)); y = q[..., 1]; kn = np.exp(-((y - .49) / .09) ** 2) + np.exp(-((y - .16) / .09) ** 2) * 1.4 + .3; d = leg(q) - g - bag * np.clip((.8 - y) / .3, 0, 1) + tap * np.clip((.45 - y) / .3, 0, 1) - folds(q, amp) * kn; d = smax(d, y0 - y, .006); return np.maximum(np.maximum(d, y - .885), .004 - q[..., 0])
        a = (0, y0 - .02, -.16); b = (.25, .9, .17); sdf(m, f, (a[0] if s > 0 else -b[0], a[1], a[2]), (b[0] if s > 0 else 0, b[1], b[2]), vox, ratio, "L" + k)
def fist(q, g=0): # a round mitt
    W, H_ = f3(WR), f3(HA); d_ = (H_ - W) / np.linalg.norm(H_ - W); f = f3((0, .12, -1)); f = f - d_ * (f @ d_); f /= np.linalg.norm(f); c = W + d_ * .074
    d = smin(np.linalg.norm(q - c, axis=-1) - .072, cap(q, W - d_ * .03, c, .031, .04), .02); return d - g
def hands_(m, g=0, cut=None, split=(), vox=.0046, ratio=.36):
    d_ = f3((HA - WR) / np.linalg.norm(HA - WR)); end = lambda q, d: d if cut is None else smax(d, (q - f3(WR)) @ d_ - cut, .003)
    for s, k in ((-1, "L"), (1, "R")):
        sp = [(a, (lambda c, t=t, s=s: t(c * (s, 1, 1)))) for a, t in split]; lo, hi = (.47, .74, -.16), (.79, 1.11, .11); sdf(m, lambda P, s=s: end(P * f3((s, 1, 1)), fist(P * f3((s, 1, 1)), g)), (lo[0] if s > 0 else -hi[0], lo[1], lo[2]), (hi[0] if s > 0 else -lo[0], hi[1], hi[2]), vox, ratio, "A" + k, split=sp)
def hands(): hands_(SKIN)
def arms(): sdf(SKIN, lambda P: np.maximum(arm(ab(P)), .03 - (armt(ab(P)) + 0) * .3), (-.6, .97, -.09), (.6, 1.5, .09), .0085, .34, "U"); hands()
def legs():
    for s, k in ((-1, "L"), (1, "R")): sdf(SKIN, lambda P, s=s: np.maximum(np.maximum(leg(P * f3((s, 1, 1))), P[..., 1] - .86), .003 - P[..., 0] * s), (0 if s > 0 else -.22, .05, -.13), (.22 if s > 0 else 0, .88, .14), .0085, .3, "L" + k)
def gloves_(m, half=False, g=.004): 
    d_ = f3((HA - WR) / np.linalg.norm(HA - WR)); hands_(m, g, cut=.075 if half else None)
    both(lambda s, k: cuff(m, lerp(mx(EL, s), mx(WR, s), .86), mx(WR, s), .037, .045, "A" + k, .008))
# ================= shoes =================
def boot(m, sole=INK, trim=PD, h=.3, bulk=1.0, lace=GREY):
    for s, k in ((-1, "L"), (1, "R")):
        def f(P, s=s): q = P * f3((s, 1, 1)) - f3((.122, 0, 0)); d = path(q, [(0, h, .012), (0, .15, .02), (0, .085, .028)], [.057 * bulk, .05 * bulk, .052 * bulk], .02); d = smin(d, el(q, (0, .058, -.03), (.05 * bulk, .05, .105)), .03); d = smin(d, el(q, (.002, .052, -.1), (.051 * bulk, .042, .055)), .025); d = smin(d, el(q, (0, .07, .055), (.043 * bulk, .05, .04)), .02); d = d - .0016 * np.sin(q[..., 1] * 150 + q[..., 2] * 60) * np.exp(-((q[..., 1] - .17) / .05) ** 2); return np.maximum(np.maximum(d, .022 - q[..., 1]), q[..., 1] - h)
        x = s * .122; X = .09 * bulk; sdf(m, f, (x - X, 0, -.18), (x + X, h + .02, .12), .0065, .32, "L" + k); loft(sole, [(-.165, .03, .017, .02), (-.13, .05 * bulk, .021, .02), (-.05, .055 * bulk, .02, .019), (.03, .047 * bulk, .022, .021), (.09, .044 * bulk, .023, .022), (.104, .03, .02, .022)], 24, 1, uv="L" + k); PARTS[-1][0].data.transform(Matrix.Translation((x, 0, 0))); [box(sole, (x, .008, -.13 + i * .037), (.088 * bulk, .018, .02), .004, uv="L" + k) for i in range(7)]
        if trim: cuff(trim, (x, h - .03, .012), (x, h + .02, .012), .061 * bulk, .042, "L" + k, .011)
        if lace: [tube(lace, [(x - .024, .115 + i * .034, -.047 + i * .006 - (.024 if i == 0 else 0)), (x, .122 + i * .034, -.056 + i * .006 - (.024 if i == 0 else 0)), (x + .024, .115 + i * .034, -.047 + i * .006 - (.024 if i == 0 else 0))], .0046, 6, uv="L" + k) for i in range(4)]
def boots(): boot(P)
def shoes():
    for s, k in ((-1, "L"), (1, "R")):
        def f(P, s=s): q = P * f3((s, 1, 1)) - f3((.122, 0, 0)); d = path(q, [(0, .155, .03), (0, .085, .032)], [.044, .046], .02); d = smin(d, el(q, (0, .056, -.03), (.047, .043, .105)), .028); d = smin(d, el(q, (.002, .05, -.098), (.05, .036, .055)), .022); d = smin(d, el(q, (0, .066, .058), (.041, .045, .038)), .02); return np.maximum(np.maximum(d, .024 - q[..., 1]), q[..., 1] - .16)
        x = s * .122; sdf(P, f, (x - .08, 0, -.18), (x + .08, .18, .12), .0055, .32, "L" + k, split=[(WHT, lambda c: c[:, 2] < -.118), (PD, lambda c: c[:, 1] > .138)]); loft(WHT, [(-.166, .03, .015, .021), (-.13, .05, .02, .022), (-.05, .055, .02, .021), (.03, .047, .022, .022), (.09, .044, .024, .025), (.105, .03, .02, .026)], 26, 1, uv="L" + k); PARTS[-1][0].data.transform(Matrix.Translation((x, 0, 0))); loop(PD, .02, .056, .134, -.03, .004, uv="L" + k); PARTS[-1][0].data.transform(Matrix.Translation((x, 0, 0))); [tube(WHT, [(x - .024, .083 + i * .013, -.066 + i * .021), (x, .092 + i * .014, -.072 + i * .022), (x + .024, .083 + i * .013, -.066 + i * .021)], .0045, 6, uv="L" + k) for i in range(4)]; [tube(PD, [(x + j * .05, .05, -.05), (x + j * .049, .085, .01), (x + j * .045, .075, .055)], .006, 6, uv="L" + k) for j in (-1, 1)]
# ================= everyday clothes =================
def tee(m=P, col=PD): top(m, .011, .925, .58, wide=.014); loop(col, 1.492, .069, .068, .012, .0085, uv="U"); both(lambda s, k: cuff(col, lerp(mx(SH, s), mx(EL, s), .52), mx(EL, s), .0665, .022, "A" + k, .005))
def stripes(): top(P, .011, .925, .58, wide=.014, split=[(WHT, lambda c: ((c[:, 1] * 16.5) % 1 < .42) & (np.abs(c[:, 0]) < .2 - np.clip(1.4 - c[:, 1], 0, .2) * .3))]); loop(WHT, 1.492, .069, .068, .012, .0085, uv="U"); both(lambda s, k: cuff(WHT, lerp(mx(SH, s), mx(EL, s), .52), mx(EL, s), .0665, .022, "A" + k, .005))
def hoodback(m, w=1): sdf(m, lambda P: smax(smin(el(P, (0, 1.485, .085), (.135 * w, .075, .085)), path(ab(P), [(.0, 1.5, .1), (.1, 1.51, .03), (.055, 1.46, -.07)], [.04, .038, .024], .03), .04), -el(P, (0, 1.545, .03), (.085, .085, .1)), .02), (-.18, 1.38, -.12), (.18, 1.6, .2), .008, .32, "U")
def hoodie():
    top(P, .024, .925, 1.86, amp=.0045, wide=.006, bag=.006); hoodback(P); loop(PD, .938, .165, .12, .004, .017, uv="U"); both(lambda s, k: cuff(PD, lerp(mx(EL, s), mx(WR, s), .82), mx(WR, s), .048, .04, "A" + k, .01)); [tube(WHT, [(s * .034, 1.475, -.098), (s * .038, 1.42, -.125), (s * .04, 1.34, -.137)], .0052, 7, uv="U") for s in (-1, 1)]; [cyl(STEEL, (s * .04, 1.335, -.138), .0065, .02, seg=8, uv="U", b=.002) for s in (-1, 1)]
    sdf(P, lambda P: np.maximum(np.maximum(torso(P, .036, False), np.abs(P[..., 1] - 1.04) - .062), np.maximum(np.abs(P[..., 0]) - .125 + np.clip(P[..., 1] - 1.02, 0, 1) * .7, P[..., 2] + .03)), (-.15, .96, -.18), (.15, 1.12, 0), .007, .3, "U")
def jacket():
    top(WHT, .008, .95, .3, vox=.009); top(P, .027, .945, 1.84, open_=.052, amp=.004, bag=.006); loop(PD, .955, .165, .118, .004, .017, uv="U"); both(lambda s, k: cuff(PD, lerp(mx(EL, s), mx(WR, s), .81), mx(WR, s), .049, .045, "A" + k, .01)); shell(PD, [(1.465, .098, .088, .012), (1.505, .1, .098, .02), (1.53, .1, .1, .024)], a0=.5, a1=2 * pi - .5, thick=.013, seg=24, uv="U"); [tube(GOLD, [(s * .056, .97, -.128), (s * .06, 1.2, -.128), (s * .078, 1.38, -.132), (s * .07, 1.47, -.082)], .0046, 6, uv="U") for s in (-1, 1)]; [box(PD, (s * .125, 1.12, -.122), (.065, .012, .012), .004, uv="U", rot=(0, -s * .5, s * .5)) for s in (-1, 1)]
def overalls():
    top(WHT, .011, .95, .58); legs_top = None; loop(GREY, 1.492, .069, .068, .012, .0085, uv="U")
    sdf(P, lambda P: np.maximum(torso(P, .022, False), np.maximum(.93 - P[..., 1], np.where(P[..., 2] < 0, P[..., 1] - 1.36 + np.clip(np.abs(P[..., 0]) - .08, 0, 1) * 4, P[..., 1] - 1.12))), (-.22, .91, -.18), (.22, 1.4, .18), .0078, .3, "U"); [tube(P, [(s * .078, 1.345, -.137), (s * .1, 1.44, -.095), (s * .1, 1.482, .012), (s * .07, 1.38, .125), (s * .045, 1.1, .115)], .0125, 8, uv="U") for s in (-1, 1)]; [cyl(GOLD, (s * .078, 1.33, -.15), .013, .01, "z", .003, 14, uv="U") for s in (-1, 1)]
    sdf(PD, lambda P: np.maximum(np.maximum(torso(P, .032, False), np.abs(P[..., 1] - 1.235) - .05), np.maximum(np.abs(P[..., 0]) - .07, P[..., 2] + .03)), (-.09, 1.17, -.18), (.09, 1.3, 0), .006, .35, "U")
def suit():
    top(WHT, .007, .96, 1.93, vox=.009); top(P, .021, .88, 1.8, amp=.002, open_=.03, vee=.12, wide=.008); melt(RED, [(0, 1.468, -.094, .014, .8, .6)], .005, 2, .6, uv="U"); plate(RED, [(-.012, .06), (.012, .06), (.022, -.13), (0, -.16), (-.022, -.13)], .01, (0, 1.4, -.118), (-.1, 0, 0), b=.003, uv="U"); [plate(PD, [(0, 0), (s * .055, .11), (s * .085, .17), (s * .06, .22), (s * .02, .25)][::s], .012, (s * .014, 1.225, -.143), (-.1, -s * .22, 0), b=.004, uv="U") for s in (-1, 1)]; [sph(INK, (.0, y, -.14), .008, 1, .5, seg=10, uv="U") for y in (1.17, 1.09)]; box(WHT, (-.115, 1.335, -.133), (.045, .02, .012), .003, rot=(0, .45, 0), uv="U")
def dress(): top(P, .013, 1.0, .4); loop(WHT, 1.492, .069, .068, .012, .0085, uv="U"); shell(P, [(.6, .29, .265, .01), (.7, .262, .235, .01), (.82, .24, .2, .008), (.94, .2, .155, .004), (1.03, .143, .108, .002)], uv="P", folds=.07, thick=.01); loop(WHT, 1.035, .142, .104, .002, .013, uv="U"); loop(WHT, .605, .29, .265, .01, .008, uv="P")
def puffer():
    def f(P): q = ab(P); at = armt(q); b = torso(q); r = np.where((q[..., 0] > .2) & (at > .1), np.sin(at * 13), np.sin(q[..., 1] * 98)); d = b - .034 - .011 * np.abs(r) ** .6; d = smax(d, .94 - q[..., 1], .02); d = smax(d, q[..., 1] - 1.55, .02); d = smax(d, -el(P, (0, 1.6, -.0), (.075, .13, .085)), .01); return smax(d, np.where(q[..., 0] > .15, (at - 1.84) * .27, -1), .012)
    sdf(P, f, (-.64, .92, -.22), (.64, 1.58, .2), .0078, .28, "U"); tube(INK, [(0, .955, -.142), (0, 1.12, -.142), (0, 1.36, -.166), (0, 1.5, -.12)], .006, 6, uv="U"); both(lambda s, k: cuff(PD, lerp(mx(EL, s), mx(WR, s), .84), mx(WR, s), .043, .035, "A" + k, .009))
def belt(m=LEAD, y=1.0, b=GOLD, w=.148, d=.106): loop(m, y, w, d, .003, .013, uv="U"); PARTS[-1][0].data.transform(Matrix.Translation((0, y, 0)) @ Matrix.Scale(1.7, 4, (0, 1, 0)) @ Matrix.Translation((0, -y, 0))); b and box(b, (0, y, -d - .012), (.052, .04, .012), .006, uv="U")
def jeans(): legs_(P, y1=.985); both(lambda s, k: (cuff(PD, (s * .1195, .125, .012), (s * .118, .2, .008), .061, .04, "L" + k, .008)))
def shorts(): legs_(P, .018, y0=.56, bag=.018, y1=.985); [tube(WHT, [(s * .01, .935, -.128), (s * .022, .86, -.13)], .004, 6, uv="P") for s in (-1, 1)]
def cargo(): legs_(P, .022, y0=.12, amp=.005, bag=.008, y1=.985); both(lambda s, k: (box(PD, (s * .222, .68, 0), (.03, .13, .11), .012, uv="L" + k), box(P, (s * .232, .735, 0), (.028, .035, .12), .01, uv="L" + k), cuff(PD, (s * .12, .125, .012), (s * .118, .2, .008), .06, .035, "L" + k, .012)))
def skirt(): shell(P, [(.6, .285, .26, .008), (.72, .262, .232, .008), (.86, .228, .188, .006), (.97, .19, .14, .002), (1.03, .146, .104, .002)], uv="P", folds=.09, thick=.01); loop(PD, 1.02, .147, .105, .002, .012, uv="U"); shell(PD, [(.79, .13, .09, .004), (.86, .15, .108, .006), (.95, .15, .108, .004)], uv="P", thick=.01)
SHOW = "head headf neck eyes lids lashesf brows browsf nose_button nose_point nose_wide nose_long hands arms legs shoes boots tee stripes hoodie jacket overalls suit dress puffer jeans shorts cargo skirt".split()
