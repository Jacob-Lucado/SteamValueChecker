# Hair, sculpted lock by lock on the hero skull.
import hero; from hero import *
import hero as _h
SC, SR = f3((0, 1.748, .024)), f3((.129, .132, .146))
def on(az, e, g=0): return SC + (SR + g) * f3((math.cos(e) * math.sin(az), math.sin(e), -math.cos(e) * math.cos(az)))
def line(q, front=1.794, nape=1.62, ear=1.665): x, y, z = q[..., 0], q[..., 1], q[..., 2]; low = np.where((x > .1) & (z < .055), ear, nape); return smin(front - y - np.clip(x - .05, 0, 1) * .1, smax(-.052 - z, low - y, .02), .018)
def scalp(q, g=.008, **k): return smax(el(q, SC, tuple(SR + g)), line(q, **k), .008)
def hair(fn, lo=(-.24, 1.5, -.22), hi=(.24, 2.04, .28), vox=.0048, ratio=.22, m=P): sdf(m, fn, lo, hi, vox, ratio, "H", smooth=None)
def locks(q, L, k=.0035):
    d = None
    for pts, rs in L:
        n = 3; p2 = spline(pts, n); r2 = np.interp(np.linspace(0, 1, len(p2)), np.linspace(0, 1, len(rs)), rs); lo = np.min(p2, 0) - .06; hi = np.max(p2, 0) + .06; e = np.full(q.shape[:-1], .08, np.float32); m = ((q > lo) & (q < hi)).all(-1)
        if m.any(): e[m] = path(q[m], p2, r2, .003)
        d = e if d is None else smin(d, e, k)
    return d
J = lambda i, a=1.: math.sin(i * 12.9898 + 4.1) * a
def comb(n, az0, az1, e0, e1, r, g0=.0, g1=.012, bend=0, tip=.25, seg=4, j=.0):
    """n locks side by side, lying along the skull from e0 up top down to e1"""
    out = []
    for i in range(n): u = i / max(1, n - 1); az = az0 + (az1 - az0) * u; out.append(([on(az + bend * t * t + J(i, j) * t, e0 + (e1 + J(i, j * .6) - e0) * t, g0 + (g1 - g0) * math.sin(t * 2.4)) for t in np.linspace(0, 1, seg)], [r * (1 - (1 - tip) * t ** 2.2) for t in np.linspace(0, 1, seg)]))
    return out
def short():
    L = []
    for i in range(34): a = i * 2.399; r = math.sqrt(i / 34); x, z = math.cos(a) * r * .1, math.sin(a) * r * .115; p = SC + f3((x, .128 * math.sqrt(max(.05, 1 - (x / .135) ** 2 - (z / .15) ** 2)), z)); d = f3((.018 + J(i, .012), .02 + .012 * (1 - r), -.05 - J(i + 3, .01))); L.append(([p - d * .4, p + d * .35 + f3((0, .008, 0)), p + d * .95], [.021, .02, .004]))
    for i in range(9): x = (i - 4) * .0235; L.append(([(x, 1.845, -.07), (x + .008, 1.846 - abs(x) * .1, -.115 + abs(x) * .25), (x * 1.04 + .016, 1.812 - abs(x) * .12, -.133 + abs(x) * .42)], [.02, .0195, .004]))
    hair(lambda P: smin(scalp(ab(P), .009), locks(P, L), .006))
def quiff():
    L = []
    for i in range(9): x = (i - 4) * .0245; h = 1 - abs(i - 4) / 5.5; L.append(([(x * .95, 1.822, -.1 + abs(x) * .35), (x + .006, 1.872 + .03 * h, -.125 + abs(x) * .3), (x * 1.05 + .022, 1.915 + .034 * h, -.07), (x * .9 + .04, 1.9 + .02 * h, .01 + J(i, .015))], [.02, .027, .025, .005]))
    for i in range(16): x = ((i % 6) - 2.5) * .036; z = -.05 + (i // 6) * .055; L.append(([(x, 1.862, z), (x + .008, 1.888 - z * .06, z + .05), (x * .95 + .014, 1.868 - z * .2, z + .1)], [.026, .024, .006]))
    hair(lambda P: smin(scalp(ab(P), .0055), locks(P, L), .006), hi=(.24, 2.0, .26))
def swept():
    L = [([(-.07 + i * .004, 1.862, -.055 + i * .024), (.0 + i * .008, 1.905 - i * .003, -.095 + i * .03), (.085, 1.868 - i * .006, -.105 + i * .034), (.14, 1.79 - i * .012, -.075 + i * .036), (.147, 1.735 - i * .012, -.05 + i * .036)], [.02, .03, .03, .022, .004]) for i in range(6)]
    L += [([(-.06, 1.862, -.05 + i * .035), (-.11, 1.83, -.055 + i * .036), (-.138, 1.77, -.045 + i * .036)], [.02, .02, .004]) for i in range(5)]
    hair(lambda P: smin(scalp(ab(P), .008), locks(P, L), .01), lo=(-.24, 1.55, -.22), hi=(.26, 2.0, .26))
def fade(): hair(lambda P: smin(scalp(ab(P), .003), smax(el(P, SC + f3((0, .008, 0)), tuple(SR + .011)), 1.812 - P[..., 1] - np.clip(P[..., 2], 0, .1) * .2, .012), .01) - .0012 * np.sin(P[..., 0] * 420) * np.sin(P[..., 1] * 420) * np.sin(P[..., 2] * 420), vox=.0045)
def spiky():
    L = []
    for i in range(40): e = .32 + 1.2 * (i / 40) ** .75; a = i * 2.399; p = on(a, e, -.01); d = p - (SC - f3((0, .06, 0))); d = d / np.linalg.norm(d) + f3((.1, .35, -.12 if p[2] < 0 else .12)); d /= np.linalg.norm(d); 
    for i in range(40):
        e = .3 + 1.25 * (i / 40) ** .8; a = i * 2.399; p = on(a, e, -.012)
        if p[2] < -.05 and p[1] < 1.8: continue
        d = p - (SC - f3((0, .07, 0))); d = d / np.linalg.norm(d) + f3((.12, .4, -.1)); d /= np.linalg.norm(d); l = .1 + J(i, .02) + .03 * math.sin(e); L.append(([p, p + d * l * .5, p + d * l + f3((.012, .0, -.008))], [.032, .023, .0025]))
    hair(lambda P: smin(scalp(ab(P), .009), locks(P, L, .005), .01), lo=(-.3, 1.55, -.28), hi=(.32, 2.08, .32))
def bangs(n=9, y=1.752, w=.0235, sw=.0): return [([(((i - (n - 1) / 2) * w) * .7, 1.868, -.06), (((i - (n - 1) / 2) * w) * .95 + sw * .4, 1.845, -.118 + abs(i - (n - 1) / 2) ** 2 * .0032), ((i - (n - 1) / 2) * w + sw, y + J(i, .006) + abs(i - (n - 1) / 2) * .002, -.134 + abs(i - (n - 1) / 2) ** 2 * .0046)], [.019, .0195, .005]) for i in range(n)]
def drape(y1, n=17, a0=.98, r=.026, out=.02, curl=.0, tip=.4):
    """hair hanging all the way round the back, from one temple to the other"""
    L = []
    for i in range(n): u = i / (n - 1); az = a0 + (2 * pi - 2 * a0) * u; b = on(az, .06, out); y = y1 + J(i, .012); x, z = b[0], b[2]; L.append(([on(az, 1.1, .002), on(az, .55, .012), b, (x * (1.02 + curl), (b[1] + y) / 2, z * 1.02 + .004), (x * (.93 - curl * 2.2), y, z * .93 + .004)], [r * .8, r, r * 1.1, r * 1.12, r * tip]))
    return L
def bob(): L = bangs() + drape(1.585, 19, .9, .026, .016, .05, .55); hair(lambda P: smin(scalp(ab(P), .012), locks(P, L), .01), lo=(-.24, 1.52, -.2), hi=(.24, 1.95, .27))
def long():
    L = [([(-.02, 1.868, -.06), (-.075 - i * .006, 1.855 - i * .004, -.1 + i * .02), (-.135, 1.775, -.075 + i * .02), (-.15, 1.69, -.06 + i * .02)], [.018, .024, .02, .012]) for i in range(3)] + [([(-.015, 1.868, -.06), (.055 + i * .008, 1.868 - i * .004, -.112 + i * .02), (.128, 1.79, -.085 + i * .02), (.15, 1.69, -.06 + i * .02)], [.018, .026, .022, .012]) for i in range(3)] + drape(1.35, 19, .98, .027, .018, .015, .3)
    hair(lambda P: smin(scalp(ab(P), .011), locks(P, L), .01), lo=(-.24, 1.3, -.2), hi=(.24, 1.95, .27), vox=.0058)
def ponytail():
    L = comb(17, -2.5, 2.5, 1.0, -.1, .02, 0, .008) ; T = [([(x, 1.815, .15), (x * 1.9, 1.84, .235 + y), (x * 2.5, 1.74, .3 + y), (x * 2.1 + .01, 1.56, .295 + y), (x * 1.1 + .02, 1.4 + J(i, .02), .25)], [.022, .036, .038, .03, .005]) for i, (x, y) in enumerate(((-.024, 0), (.024, 0), (0, .018), (-.012, -.02), (.014, -.018)))]; Q = [([(x, 1.86, -.075), (x * 1.5 + s * .02, 1.846, -.115), (s * .115, 1.79, -.095), (s * .138, 1.725 - i * .012, -.075)], [.016, .02, .015, .003]) for s in (-1, 1) for i, x in enumerate((s * .012, s * .035))]
    hair(lambda P: smin(smin(scalp(ab(P), .008), locks(P, Q), .008), locks(P, T), .008), lo=(-.2, 1.34, -.2), hi=(.2, 1.95, .38)); ring(TEAL, (0, 1.822, .163), .031, .011, (.5, 0, 0), seg=20, rs=8)
def bun():
    T = [([SC + f3((math.cos(a) * .02, .115, .06 + math.sin(a) * .02)), SC + f3((math.cos(a) * .062, .16, .07 + math.sin(a) * .055)), SC + f3((math.cos(a + 1.5) * .045, .2, .075 + math.sin(a + 1.5) * .04)), SC + f3((0, .205, .075))], [.02, .03, .024, .012]) for a in np.linspace(0, 2 * pi, 8, endpoint=False)]; Q = [([(s * .02, 1.868, -.07), (s * .07, 1.85, -.112), (s * .118, 1.79, -.09), (s * .142, 1.7, -.068)], [.014, .02, .015, .003]) for s in (-1, 1)]
    hair(lambda P: smin(smin(scalp(ab(P), .008), locks(P, Q), .008), locks(P, T, .004), .006)); ring(PNK, (0, 1.872, .083), .046, .012, (1.2, 0, 0), seg=22, rs=8)
def mohawk():
    L = [([(x, 1.85, z), (x * 1.3, 1.935 + .02 * math.cos(z * 9), z + .006), (x * .5 + .004, 2.015 + .045 * math.cos(z * 9 + .4) + J(i, .008), z + .03)], [.032, .026, .003]) for i, (z, x) in enumerate((z, x) for z in np.linspace(-.115, .165, 11) for x in (-.014, .014))]
    hair(lambda P: locks(P, L, .006), lo=(-.1, 1.78, -.2), hi=(.1, 2.12, .28)); hair(lambda P: scalp(ab(P), .003), m=M("#8c8c8c", .95, 0, 0, 1), vox=.006)
def afro(): c = SC + f3((0, .058, .012)); B = [c + .152 * f3((math.cos(i * 2.399) * math.sqrt(max(0, 1 - y * y)), y, math.sin(i * 2.399) * math.sqrt(max(0, 1 - y * y)) * 1.02)) for i, y in ((i, -.6 + 1.58 * i / 70) for i in range(70))]; hair(lambda P: smax(smin(el(P, c, .158), np.min([np.linalg.norm(P - b, axis=-1) for b in B], axis=0) - .036, .012), line(ab(P), front=1.8), .012), lo=(-.24, 1.6, -.2), hi=(.24, 2.03, .25), vox=.0062, ratio=.3)
def curls():
    L = []
    for i in range(62):
        y = -.25 + 1.22 * i / 62; a = i * 2.399; p = SC + (SR + .012) * f3((math.cos(a) * math.sqrt(max(0, 1 - y * y)), y, math.sin(a) * math.sqrt(max(0, 1 - y * y))))
        if p[2] < -.06 and p[1] < 1.79 or p[1] < 1.67 and p[2] < .05: continue
        n = (p - SC) / np.linalg.norm(p - SC); u = np.cross(n, (0, 1, .3)); u /= np.linalg.norm(u); w = np.cross(n, u); L.append(([p + (u * math.cos(t) + w * math.sin(t)) * .018 + n * t * .005 for t in np.linspace(0, 5, 6)], [.0125, .014, .014, .013, .011, .006]))
    hair(lambda P: smin(scalp(ab(P), .008), locks(P, L, .003), .008), vox=.005, ratio=.24)
def braids():
    Q = [([(s * .008, 1.868, -.065), (s * .06, 1.853, -.112), (s * .118, 1.79, -.088), (s * .142, 1.7, -.05)], [.016, .021, .018, .012]) for s in (-1, 1)] + comb(9, -2.6, 2.6, .9, -.25, .018, 0, .007); hair(lambda P: smin(scalp(ab(P), .008), locks(P, Q), .01), lo=(-.2, 1.58, -.2), hi=(.2, 1.95, .24))
    def br(P): q = ab(P); a = q[..., 1] * 74; dx, dz = np.cos(a) * .012, np.sin(a * 2) * .008; r = .021 + (q[..., 1] - 1.33) * .018; c = lambda s: np.sqrt((q[..., 0] - .146 - s * dx) ** 2 + (q[..., 2] - .03 - s * dz + (1.65 - q[..., 1]) * .1) ** 2) - r; return smax(smin(c(1), c(-1), .004), np.abs(q[..., 1] - 1.505) - .175, .012)
    hair(br, lo=(-.2, 1.31, -.06), hi=(.2, 1.7, .09), vox=.0048); both(lambda s, k: (ring(PNK, (s * .146, 1.335, -.001), .019, .009, (pi / 2, 0, 0), seg=16, rs=7), sph(P, (s * .146, 1.305, -.004), .021, 1.4, seg=14)))
def pigtails():
    Q = [([(0, 1.868, -.065), (s * .06, 1.856, -.112), (s * .118, 1.8, -.08), (s * .14, 1.775, .0)], [.016, .022, .02, .014]) for s in (-1, 1)] + bangs(7, 1.768, .022); T = [([(s * .135, 1.79, .04), (s * (.215 + x), 1.8, .045 + z), (s * (.25 + x), 1.7, .05 + z), (s * (.225 + x * .6), 1.56, .045 + z * .6), (s * .205, 1.47 + J(i, .015), .04)], [.024, .034, .036, .027, .005]) for s in (-1, 1) for i, (x, z) in enumerate(((0, -.022), (0, .022), (.022, 0), (-.02, 0)))]
    hair(lambda P: smin(smin(scalp(ab(P), .009), locks(P, Q), .008), locks(P, T), .006), lo=(-.32, 1.43, -.2), hi=(.32, 1.95, .24)); both(lambda s, k: ring(TEAL, (s * .152, 1.793, .042), .028, .011, (0, pi / 2, -s * .15), seg=18, rs=8))
def dreads():
    L = []
    for i in range(34):
        az = .75 + (2 * pi - 1.5) * ((i * .618) % 1); e = .25 + 1.0 * (i / 34); b = on(az, 0, .02 + .012 * (i % 3)); y = 1.5 + J(i, .05); L.append(([on(az, e, 0), on(az, e * .6 + .15, .022), b, (b[0] * 1.05, (b[1] + y) / 2, b[2] * 1.05), (b[0] * 1.0, y, b[2] * 1.0)], [.013, .0145, .0145, .014, .008]))
    for i in range(7): x = (i - 3) * .03; L.append(([(x * .6, 1.872, -.03), (x + .02, 1.872, -.1), (x * 1.2 + .05, 1.82 - i * .006, -.128 + abs(x) * .4), (x * 1.2 + .075, 1.755 - i * .008, -.115 + abs(x + .03) * .5)], [.013, .015, .0145, .008]))
    hair(lambda P: smin(scalp(ab(P), .006), locks(P, L, .002) + .0012 * np.sin(P[..., 1] * 330), .006), lo=(-.24, 1.42, -.22), hi=(.26, 1.95, .26), vox=.005, ratio=.22)
def beard():
    def f(P): q = ab(P); d = face(P, 0) - .016 - .004 * np.sin(q[..., 0] * 160 + q[..., 1] * 40) * np.sin(q[..., 1] * 90); d = smin(d, el(q, (0, 1.565, -.082), (.042, .045, .034)), .02); up = np.where(q[..., 0] < .034, 1.604, 1.612 + np.clip(q[..., 0] - .034, 0, 1) * 1.0); d = smax(d, q[..., 1] - up, .006); d = smax(d, P[..., 2] - .018, .008); d = smax(d, 1.535 - q[..., 1] - np.clip(-.02 - P[..., 2], 0, .1) * .3, .01); return smin(d, path(q, [(.003, 1.6375, -.134), (.026, 1.635, -.1255), (.042, 1.615, -.106), (.05, 1.595, -.09)], [.0085, .0095, .0085, .008], .004), .006)
    hair(f, lo=(-.17, 1.47, -.17), hi=(.17, 1.74, .06), vox=.0044)
def goatee(): hair(lambda P: smin(smax(smin(face(P, 0) - .008, el(P, (0, 1.558, -.09), (.02, .03, .02)), .012), np.maximum(np.abs(P[..., 0]) - .024, np.maximum(P[..., 1] - 1.6, P[..., 2] + .06)), .006), path(ab(P), [(.003, 1.6365, -.1335), (.026, 1.634, -.125), (.038, 1.615, -.108)], [.007, .0075, .002], .004), .004), lo=(-.06, 1.5, -.16), hi=(.06, 1.66, -.03), vox=.0036)
def stubble(): sdf(M("#c9c0bd", .8, 0, 0, 1), lambda P: smax(smax(face(P, 0) - .0014, ab(P)[..., 1] - np.where(np.abs(P[..., 0]) < .032, 1.604, 1.606 + np.clip(np.abs(P[..., 0]) - .032, 0, 1) * .75), .003), np.maximum(P[..., 2] - .0, 1.545 - P[..., 1]), .004), (-.16, 1.52, -.17), (.16, 1.72, .02), .0044, .25)
def moustache(): hair(lambda P: path(ab(P), [(.002, 1.637, -.135), (.022, 1.636, -.132), (.046, 1.626, -.115), (.062, 1.638, -.1)], [.0095, .0115, .008, .002], .005), lo=(-.08, 1.6, -.16), hi=(.08, 1.66, -.08), vox=.003)
SHOW = "short quiff swept fade spiky bob long ponytail bun mohawk afro curls braids pigtails dreads beard goatee stubble moustache".split()
