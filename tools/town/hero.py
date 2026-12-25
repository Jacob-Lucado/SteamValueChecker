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
folk.weights = weights; EY = f3((.0505, 1.688, -.0985)); ER = .0312
LIP, LIPF = M("#f0c4b8", .42, 0, 0, 1), M("#e59a94", .3, 0, 0, 1)
# ================= heads =================
def face(P, fem):
    q = P * f3((1, 1, 1)); q = np.concatenate([np.abs(q[..., :1]), q[..., 1:]], -1); g = 1 if fem else 0
    d = el(q, (0, 1.748, .024), (.129, .132, .146)); d = smin(d, el(q, (0, 1.69, -.02), (.113, .1, .104)), .04); d = smin(d, el(q, (0, 1.628, -.044), (.07 - .009 * g, .05, .062)), .05); d = smin(d, el(q, (0, 1.582 + .004 * g, -.083 + .003 * g), (.03 - .009 * g, .021 - .002 * g, .022)), .036)
    d = smin(d, cap(q, (.092 - .008 * g, 1.66, .012), (.05 - .01 * g, 1.594 + .003 * g, -.055), .026 - .004 * g, .02), .04); d = smin(d, el(q, (.068, 1.662, -.066), (.031, .025 + .002 * g, .032)), .034)
    d = smin(d, cap(q, (.012, 1.724, -.106), (.074, 1.726, -.082), .0165 - .005 * g, .013), .024)
    d = smax(d, -el(q, EY + f3((.002, .008, -.043)), (.038, .021, .026)), .02)
    d = smin(d, path(q, [(0, 1.718, -.112), (0, 1.69, -.121), (0, 1.664, -.135)], [.008, .0095, .0125 - .002 * g], .01), .017); d = smin(d, el(q, (0, 1.659, -.136 + .001 * g), (.0145 - .002 * g, .0125 - .001 * g, .0135)), .008); d = smin(d, el(q, (.0155 - .003 * g, 1.6555, -.124), (.0095 - .001 * g, .0085, .011)), .008); d = smax(d, -el(q, (.0085, 1.6475, -.129), (.0042, .004, .006)), .004)
    d = smin(d, el(q, (.05, 1.657, -.094), (.03, .013, .019)), .018)
    lid = np.linalg.norm(q - EY, axis=-1) - (ER + .0042); x = (q[..., 0] - EY[0] - .001) / (.0325 + .001 * g); u = np.clip(1 - x * x, 0, 1); yy = q[..., 1] - EY[1] - .002 * x; opn = np.where(yy > 0, yy - (.0205 + .0025 * g) * u ** .62, -yy - .0165 * u ** .7); opn = np.maximum(opn, q[..., 2] - (EY[2] - .004)); lid = smax(lid, -opn * .8, .002); lid = np.maximum(lid, q[..., 2] - EY[2]); d = smin(d, lid, .0065); d = smax(d, -(np.maximum(opn, np.linalg.norm(q - EY, axis=-1) - ER - .02)) * .8, .0015)
    d = smin(d, cap(q, (0, 1.6235, -.1195), (.029, 1.6262, -.106), .0068 + .0012 * g, .002), .006); d = smin(d, cap(q, (0, 1.6112, -.1175), (.0205, 1.6165, -.1075), .0082 + .0014 * g, .0035), .007); d = smax(d, -cap(q, (0, 1.6178, -.1325), (.0325, 1.6262, -.1105), .0026, .002), .003); d = smax(d, -el(q, (0, 1.597, -.121), (.014, .004, .006)), .008)
    e = el(q @ np.array(Euler((0, -.35, -.12)).to_matrix(), np.float32), f3((.135, 1.688, .022)) @ np.array(Euler((0, -.35, -.12)).to_matrix(), np.float32), (.0125, .033, .021)); e = smin(e, el(q, (.133, 1.66, .01), (.008, .012, .011)), .008); e = smax(e, -el(q, (.153, 1.69, .012), (.011, .02, .011)), .006); d = smin(d, e, .008)
    n = path(q, [(0, 1.44, .02), (0, 1.52, .016), (0, 1.62, .014)], [.062 - .012 * g, .052 - .008 * g, .056 - .006 * g], .03); n = smin(n, cap(q, (.05, 1.6, .02), (.012, 1.475, -.032), .013 - .003 * g, .009), .02); d = smin(d, n, .03); return np.maximum(d, 1.475 - q[..., 1])
def head_(fem):
    ax = lambda c: np.abs(c[:, 0]); lips = lambda c: (c[:, 2] < -.104) & (((ax(c) / .0295) ** 2 + ((c[:, 1] - 1.6185 - ax(c) * .14) / .0145) ** 2) < 1); bl = lambda c: ((((ax(c) - .073) / .024) ** 2 + ((c[:, 1] - 1.655) / .014) ** 2 < 1) & (c[:, 2] < -.05)) | ((ax(c) < .013) & (abs(c[:, 1] - 1.659) < .01) & (c[:, 2] < -.13)) | ((ax(c) > .141) & (c[:, 2] < .02))
    sdf(SKIN, lambda P: face(P, fem), (-.175, 1.47, -.17), (.175, 1.9, .19), .0036, .2)
    sdf(LIPF if fem else LIP, lambda P: smax(face(P, fem) - .0009, np.sqrt((ab(P)[..., 0] / .0305) ** 2 + ((P[..., 1] - 1.6182 - ab(P)[..., 0] * .15) / .0138) ** 2) * .014 - .014, .0025), (-.036, 1.598, -.15), (.036, 1.642, -.095), .0024, .4)
def head(): head_(0)
def headf(): head_(1)
def neck(): sdf(SKIN, lambda P: np.maximum(torso(P, -.002), np.abs(P[..., 1] - 1.45) - .07), (-.2, 1.37, -.13), (.2, 1.52, .13), .008, .4, "U")
def eyes_(fem):
    k_ = 1.0
    def f(s, k):
        c = EY * (s, 1, 1); fw = f3((s * .16, .0, -1)); fw = fw / np.linalg.norm(fw); at = lambda t: tuple(c + fw * t); r = (0, -s * .16, 0); sph(WHT, tuple(c), ER, seg=30); sph(M("#ffffff", .22, 0, .1, 1), at(ER - .0068), .0172, 1, .46, rot=r, seg=26); sph(M("#8a8a8a", .22, 0, 0, 1), at(ER - .0078), .0186, 1, .4, rot=r, seg=26); sph(BLK, at(ER - .0032), .0092, 1, .5, rot=r, seg=18); sph(M("#ffffff", .1, 0, 1), tuple(np.array(at(ER + .0022)) + (.0062, .0068, 0)), .0042, 1, .55, seg=12); sph(M("#ffffff", .1, 0, .7), tuple(np.array(at(ER + .0022)) - (.006, .006, 0)), .002, 1, .55, seg=8)
    both(f)
def eyes(): eyes_(0)
def lids(): both(lambda s, k: sph(SKIN, tuple(EY * (s, 1, 1)), ER + .0016, seg=26))
def lash_(fem):
    def f(s, k):
        P = []; 
        for t in np.linspace(-1, 1, 9): u = max(0, 1 - t * t); x = t * .0328; y = (.0205 + .0025 * fem) * u ** .62 + .002 * t + .0006; r = ER + .0052; z = -math.sqrt(max(1e-6, r * r - x * x - y * y)); P.append(tuple((EY + f3((x + .001, y, z))) * (s, 1, 1)))
        tube(INK, P, [.0012, .0025, .0033 + .001 * fem, .0036 + .0012 * fem, .003 + .0016 * fem, .0014], 7, uv="H")
        if fem: e = np.array(P[-1]); [tube(INK, [tuple(np.array(P[-2 - j])), tuple(np.array(P[-2 - j]) + (s * (.011 - j * .003), .007 + j * .002, -.003))], [.0028, .0006], 6, curve=0, uv="H") for j in range(3)]
    both(f)
def lashes(): lash_(0)
def lashesf(): lash_(1)
def brow_(fem): sdf(P, lambda q: path(np.concatenate([np.abs(q[..., :1]), q[..., 1:]], -1), [(.0195, 1.7325, -.1235), (.047, 1.7405 + .004 * fem, -.1195), (.08, 1.7275 + .003 * fem, -.0975)], [.0078 - .003 * fem, .0085 - .003 * fem, .0028], .004, ((0, 0, 1), 1.25)) , (-.1, 1.7, -.15), (.1, 1.76, -.07), .0032, .45)
def brows(): brow_(0)
def browsf(): brow_(1)
def mouth(): tube(M("#7a3431", .5), [(-.0325, 1.6266, -.1085), (-.017, 1.6198, -.1222), (0, 1.6176, -.1262), (.017, 1.6198, -.1222), (.0325, 1.6266, -.1085)], [.001, .0022, .0024, .0022, .001], 7, uv="H")
def mouthopen(): sph(M("#4a1218", .6), (0, 1.612, -.112), .023, .72, .72, seg=22); box(WHT, (0, 1.6215, -.1255), (.03, .007, .006), .0025); sph(M("#e0626b", .5), (0, 1.6035, -.121), .013, .5, .5, seg=12)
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
        q = ab(P); b = torso(q, 0, sl > .02); at = armt(q); low = np.clip((1.2 - q[..., 1]) / .25, 0, 1); d = b - g - bag * np.clip(at, 0, 1) * (q[..., 0] > .2) - wide * low; w = np.clip(1.25 - q[..., 1], 0, .3) / .3 + np.exp(-((at - 1) / .25) ** 2) * (q[..., 0] > .25) + .25; d = d - folds(P, amp) * w; d = smax(d, y0 - q[..., 1], .008); nk = q[..., 1] - neck_ + vee * np.clip(1 - q[..., 0] / .07, 0, 1) * (q[..., 2] < 0); d = smax(d, nk, .006)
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
def fist(q, g=0): # a relaxed hand, palm in
    W, H_ = f3(WR), f3(HA); d_ = (H_ - W) / np.linalg.norm(H_ - W); f = f3((0, .12, -1)); f = f - d_ * (f @ d_); f /= np.linalg.norm(f); n = np.cross(d_, f); inn = -n if n[0] > 0 else n; c = W + d_ * .052
    d = cap(q, W - d_ * .03, W + d_ * .02, .0285, .03); d = smin(d, smin(cap(q, c + f * .022, c + f * .02 + d_ * .03, .0215, .019), cap(q, c - f * .02, c - f * .02 + d_ * .026, .021, .018), .022), .02)
    for j in range(4): b = c + f * (.0315 - j * .0205) + d_ * .034; L = (.033, .037, .035, .028)[j]; m1 = b + d_ * L + inn * .006; m2 = m1 + d_ * L * .62 + inn * .017; d = smin(d, path(q, [b, m1, m2], [.0118, .0108, .0088], .004), .0055)
    b = c + f * .024 - d_ * .012 + inn * .004; m1 = b + f * .024 + d_ * .024 + inn * .008; m2 = m1 + d_ * .026 + f * .003 + inn * .004; return smin(d, path(q, [b, m1, m2], [.0165, .0132, .01], .005), .01) - g
def hands_(m, g=0, cut=None, split=(), vox=.0046, ratio=.36):
    d_ = f3((HA - WR) / np.linalg.norm(HA - WR)); end = lambda q, d: d if cut is None else smax(d, (q - f3(WR)) @ d_ - cut, .003)
    for s, k in ((-1, "L"), (1, "R")):
        sp = [(a, (lambda c, t=t, s=s: t(c * (s, 1, 1)))) for a, t in split]; lo, hi = (.47, .77, -.12), (.76, 1.09, .09); sdf(m, lambda P, s=s: end(P * f3((s, 1, 1)), fist(P * f3((s, 1, 1)), g)), (lo[0] if s > 0 else -hi[0], lo[1], lo[2]), (hi[0] if s > 0 else -lo[0], hi[1], hi[2]), vox, ratio, "A" + k, split=sp)
def hands(): hands_(SKIN)
def arms(): sdf(SKIN, lambda P: np.maximum(arm(ab(P)), .03 - (armt(ab(P)) + 0) * .3), (-.6, .97, -.09), (.6, 1.5, .09), .0085, .34, "U"); hands()
def legs():
    for s, k in ((-1, "L"), (1, "R")): sdf(SKIN, lambda P, s=s: np.maximum(np.maximum(leg(P * f3((s, 1, 1))), P[..., 1] - .86), .003 - P[..., 0] * s), (0 if s > 0 else -.22, .05, -.13), (.22 if s > 0 else 0, .88, .14), .0085, .3, "L" + k)
def gloves_(m, half=False, g=.004): 
    d_ = f3((HA - WR) / np.linalg.norm(HA - WR)); hands_(m, g, cut=.104 if half else None)
    both(lambda s, k: cuff(m, lerp(mx(EL, s), mx(WR, s), .86), mx(WR, s), .037, .045, "A" + k, .008))
# ================= shoes =================
def boot(m, sole=INK, trim=PD, h=.3, bulk=1.0, lace=GREY):
    for s, k in ((-1, "L"), (1, "R")):
        def f(P, s=s): q = P * f3((s, 1, 1)) - f3((.122, 0, 0)); d = path(q, [(0, h, .012), (0, .15, .02), (0, .085, .028)], [.057 * bulk, .05 * bulk, .052 * bulk], .02); d = smin(d, el(q, (0, .058, -.03), (.05 * bulk, .05, .105)), .03); d = smin(d, el(q, (.002, .052, -.1), (.051 * bulk, .042, .055)), .025); d = smin(d, el(q, (0, .07, .055), (.043 * bulk, .05, .04)), .02); d = d - .0016 * np.sin(q[..., 1] * 150 + q[..., 2] * 60) * np.exp(-((q[..., 1] - .17) / .05) ** 2); return np.maximum(np.maximum(d, .022 - q[..., 1]), q[..., 1] - h)
        x = s * .122; X = .09 * bulk; sdf(m, f, (x - X, 0, -.18), (x + X, h + .02, .12), .0065, .32, "L" + k); loft(sole, [(-.165, .03, .017, .02), (-.13, .05 * bulk, .021, .02), (-.05, .055 * bulk, .02, .019), (.03, .047 * bulk, .022, .021), (.09, .044 * bulk, .023, .022), (.104, .03, .02, .022)], 24, 1, uv="L" + k); PARTS[-1][0].data.transform(Matrix.Translation((x, 0, 0))); [box(sole, (x, .008, -.13 + i * .037), (.108 * bulk, .018, .02), .004, uv="L" + k) for i in range(7)]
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
def dress(): top(P, .013, 1.0, .4); loop(WHT, 1.492, .069, .068, .012, .0085, uv="U"); shell(P, [(.6, .29, .265, .01), (.7, .262, .235, .01), (.82, .22, .188, .008), (.94, .172, .132, .004), (1.03, .143, .108, .002)], uv="P", folds=.07, thick=.01); loop(WHT, 1.035, .142, .104, .002, .013, uv="U"); loop(WHT, .605, .29, .265, .01, .008, uv="P")
def puffer():
    def f(P): q = ab(P); at = armt(q); b = torso(q); r = np.where((q[..., 0] > .2) & (at > .1), np.sin(at * 13), np.sin(q[..., 1] * 98)); d = b - .034 - .011 * np.abs(r) ** .6; d = smax(d, .94 - q[..., 1], .02); d = smax(d, q[..., 1] - 1.55, .02); d = smax(d, -el(P, (0, 1.6, -.0), (.075, .13, .085)), .01); return smax(d, np.where(q[..., 0] > .15, (at - 1.84) * .27, -1), .012)
    sdf(P, f, (-.64, .92, -.22), (.64, 1.58, .2), .0078, .28, "U"); tube(INK, [(0, .955, -.142), (0, 1.12, -.142), (0, 1.36, -.166), (0, 1.5, -.12)], .006, 6, uv="U"); both(lambda s, k: cuff(PD, lerp(mx(EL, s), mx(WR, s), .84), mx(WR, s), .043, .035, "A" + k, .009))
def belt(m=LEAD, y=1.0, b=GOLD, w=.148, d=.106): loop(m, y, w, d, .003, .013, uv="U"); PARTS[-1][0].data.transform(Matrix.Translation((0, y, 0)) @ Matrix.Scale(1.7, 4, (0, 1, 0)) @ Matrix.Translation((0, -y, 0))); b and box(b, (0, y, -d - .012), (.052, .04, .012), .006, uv="U")
def jeans(): legs_(P, y1=.985); both(lambda s, k: (cuff(PD, (s * .1195, .125, .012), (s * .118, .2, .008), .061, .04, "L" + k, .008)))
def shorts(): legs_(P, .018, y0=.56, bag=.018, y1=.985); [tube(WHT, [(s * .01, .935, -.128), (s * .022, .86, -.13)], .004, 6, uv="P") for s in (-1, 1)]
def cargo(): legs_(P, .022, y0=.12, amp=.005, bag=.008, y1=.985); both(lambda s, k: (box(PD, (s * .222, .68, 0), (.03, .13, .11), .012, uv="L" + k), box(P, (s * .232, .735, 0), (.028, .035, .12), .01, uv="L" + k), cuff(PD, (s * .12, .125, .012), (s * .118, .2, .008), .06, .035, "L" + k, .012)))
def skirt(): shell(P, [(.68, .24, .215, .008), (.76, .222, .19, .008), (.88, .185, .148, .006), (.98, .152, .114, .002), (1.03, .146, .104, .002)], uv="P", folds=.09, thick=.01); loop(PD, 1.02, .147, .105, .002, .012, uv="U"); shell(PD, [(.79, .13, .09, .004), (.86, .15, .108, .006), (.95, .15, .108, .004)], uv="P", thick=.01)
SHOW = "head headf neck eyes lids lashes lashesf brows browsf mouth mouthopen hands arms legs shoes boots tee stripes hoodie jacket overalls suit dress puffer jeans shorts cargo skirt".split()
