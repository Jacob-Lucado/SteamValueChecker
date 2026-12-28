# The town hall, and what stands in it. Run: python3 hall.py <out file> <colliders.json> [names]
import more as M_; import build as T_; from more import *; from build import *; from kit import *; import kit, sys, json, os
add = T_.add; B, S, P = T_.B, T_.S, T_.P; OUT, COL = {}, {}
MARB, MARBD, BRASS, VELV, WALN, IVORY = S(TILE, "#f7f1e6", .22), M("#c9cfe0", .3), M("#d9a441", .24, .9), M("#8a1f38", .85), S(PLANK, "#6b3a20", .35), S(PLASTER, "#fbf4e4")
def arch(mat, x, y, z, w, h, d=.18, al=1):
    n = 12; r = w / 2; pts = [(x + math.cos(pi - i / n * pi) * r, y + h - r + math.sin(pi - i / n * pi) * r) for i in range(n + 1)]
    if al: tube(mat, [(x - r, y, z)] + [(a, b, z) for a, b in pts] + [(x + r, y, z)], d / 2, 8, curve=0)
    else: tube(mat, [(z, y, x - r)] + [(z, b, a) for a, b in pts] + [(z, y, x + r)], d / 2, 8, curve=0)
def townhall():
    w = P(BRICK); X, Z, F0, H0, F1, H1 = 16, 8.5, 1.06, 5.5, 6.8, 4.5; top = F1 + H1
    B(STONEW, -X - .7, -1.4, -Z - .7, X + .7, F0 - .02, Z + .7, .1); slab(FTILE, -X + .15, -Z + .15, X - .15, Z - .15, F0, .1); B(MARBD, -X - .4, F0 - .16, -Z - .4, X + .4, F0 - .02, Z + .4, .05, 0)
    win = lambda a, b, lo=1.0, hi=4.2: (a, b, lo, hi, "w")
    room(w, -X, -Z, X, Z, F0, H0, n=[win(1.6, 3.6), win(5.2, 7.2), win(8.6, 10.2), (13.2, 18.8, 0, 4.4, "o"), win(21.8, 23.4), win(24.8, 26.8), win(28.4, 30.4)], s=[win(2, 4), win(6, 8), win(10.6, 12.6), win(19.4, 21.4), win(24, 26), win(28, 30)], e=[win(2.4, 4.6), win(7.4, 9.6), win(12.4, 14.6)], w=[win(2.4, 4.6), win(7.4, 9.6), win(12.4, 14.6)], inner=IVORY)
    arch(TRIM, 0, F0, -Z + .13, 5.9, 4.6, .34); B(BRASS, -2.9, F0 - .015, -Z - .2, 2.9, F0 + .012, -Z + .45, .004, 0)
    [B(TRIM, *q, .06, 0) for q in ((-X - .35, F0 + H0 - .1, -Z - .35, X + .35, F0 + H0 + .22, -Z + .1), (-X - .35, F0 + H0 - .1, Z - .1, X + .35, F0 + H0 + .22, Z + .35), (-X - .35, F0 + H0 - .1, -Z, -X + .1, F0 + H0 + .22, Z), (X - .1, F0 + H0 - .1, -Z, X + .35, F0 + H0 + .22, Z))]
    slab(FWOOD, -X + .15, -Z + .15, X - .15, Z - .15, F1, .26, (-10, -4.4, 10, 4.6))
    room(w, -X, -Z, X, Z, F1, H1, n=[win(a, a + 1.7, .8, 3.3) for a in (1.8, 5.4, 9, 15.15, 21.3, 24.9, 28.5)], s=[win(a, a + 1.7, .8, 3.3) for a in (3, 8, 15.15, 22, 27)], e=[win(3, 5, .8, 3.3), win(12, 14, .8, 3.3)], w=[win(3, 5, .8, 3.3), win(12, 14, .8, 3.3)], inner=IVORY)
    B(TRIM, -X - .4, top - .12, -Z - .4, X + .4, top + .16, Z + .4, .08, 0); slab(IVORY, -X + .15, -Z + .15, X - .15, Z - .15, top + .02, .1); gable(ROOFB, w, -X, -Z, X, Z, top + .1, 4.6, 0, .9, win=True); [B(TRIM, x - .3, F0, -Z - .22, x + .3, top - .1, -Z + .02, .05, 0) for x in (-11.2, 11.2, -15.7, 15.7)]
    # two flights up to the gallery, and its rail
    for s in (-1, 1):
        stairs(WALN, s * 3.2, 2.5, s * 10, 4.5, F0, F1, 0, BRASS); tube(BRASS, [(s * 10, F1 + 1.0, -4.4), (s * 10, F1 + 1.0, 2.4)], .05, 8, curve=0); [tube(BRASS, [(s * 10, F1, z), (s * 10, F1 + 1, z)], .03, 6, curve=0) for z in np.linspace(-4.4, 2.4, 9)]; hit(s * 10 - .07, F1, -4.4, s * 10 + .07, F1 + 1.05, 2.4)
    for z in (-4.4, 4.6): tube(BRASS, [(-10, F1 + 1.0, z), (10, F1 + 1.0, z)], .05, 8, curve=0); [tube(BRASS, [(x, F1, z), (x, F1 + 1, z)], .03, 6, curve=0) for x in np.linspace(-10, 10, 25)]; hit(-10, F1, z - .07, 10, F1 + 1.05, z + .07)
    for x in (-10, -3.4, 3.4, 10):
        for z in (-4.4, 4.6): lathe(TRIM, (x, F0, z), rnd([(0, 0), (.34, 0), (.34, .25), (.22, .36), (.19, 5.1), (.3, 5.3), (.36, 5.52), (0, 5.52)], .03, 2), 22); hit(x - .25, F0, z - .25, x + .25, F1 - .2, z + .25)
    # a compass laid in the floor, a runner to the desk, and the big light
    for i in range(16): a = i * pi / 8; r = 3.0 if i % 4 == 0 else 2.2 if i % 2 == 0 else 1.5; plate(BRASS if i % 2 == 0 else M("#4d6bd8", .3), [(-.2 if i % 2 == 0 else -.12, .35), (0, r), (.2 if i % 2 == 0 else .12, .35)], .006, (0, F0 + .004, -2), (-pi / 2, 0, 0) if 0 else (-pi / 2, a, 0) if 0 else (-pi / 2, 0, a), b=0)
    ring(BRASS, (0, F0 + .005, -2), 3.25, .035, (pi / 2, 0, 0), seg=60, rs=6); B(VELV, -1.5, F0, 1.6, 1.5, F0 + .018, 7, .004, 0); [B(BRASS, s * 1.42 - .04, F0, 1.6, s * 1.42 + .04, F0 + .022, 7, .003, 0) for s in (-1, 1)]
    tube(BRASS, [(0, top, 0), (0, 9.4, 0)], .035, 8, curve=0); [ring(BRASS, (0, y, 0), r, .05, (pi / 2, 0, 0), seg=44, rs=8) for y, r in ((8.7, 1.7), (9.3, 1.0))]; [tube(BRASS, [(0, 9.6, 0), (math.cos(a) * 1.7, 8.7, math.sin(a) * 1.7)], .02, 6, curve=0) for a in np.arange(6) * pi / 3]; [sph(BULB, (math.cos(a) * r, y + .16, math.sin(a) * r), .13, seg=14) for y, r, n in ((8.7, 1.7, 12), (9.3, 1.0, 7)) for a in np.arange(n) * 2 * pi / n]
    [(lampb(x, F0 + H0 - 1.2, z, .17)) for x in (-13, 13) for z in (-4, 4)]; [(lampb(x, top - 1, z, .17)) for x in (-13, 13) for z in (-4.5, 4.5)]
    # the mayor's desk
    lathe(WALN, (0, F0, 6.2), [(1.9, 0), (1.9, 1.0), (1.6, 1.0), (1.6, 0)], 36, scale=(1.25, 1, .5)) if 0 else None; B(WALN, -2.2, F0, 5.6, 2.2, F0 + 1.0, 6.4, .06); B(MAHOG, -2.35, F0 + 1.0, 5.5, 2.35, F0 + 1.1, 6.5, .03, 0); [B(BRASS, x - .5, F0 + .22, 5.57, x + .5, F0 + .8, 5.61, .02, 0) for x in (-1.3, 0, 1.3)]; board("WELCOME", INK, GOLD, 0, 4.4, 8.2, 5.2, .9, .8); flag(-3.3, F0, 7.4, 3.2, BLUE); flag(3.3, F0, 7.4, 3.2, RED)
    # the front: steps, six columns and a pediment
    B(STONEW, -8.4, -1.2, -Z - 3.2, 8.4, F0 - .02, -Z - .5, .06); [B(STONEW, -8.4 + 0, -.8, -Z - 3.2 - .42 * (i + 1), 8.4, F0 - .02 - (F0 / 5) * (i + 1), -Z - 3.2 - .42 * i, .04, 0) for i in range(4)]; ramp(-8.4, -Z - 5.3, 8.4, -Z - 3.2, 0, F0 - .02, 1)
    for x in (-7.4, -4.9, -3.1, 3.1, 4.9, 7.4): lathe(TRIM, (x, F0, -Z - 2.4), rnd([(0, 0), (.52, 0), (.52, .3), (.38, .45), (.33, 4.9), (.46, 5.1), (.54, 5.5), (0, 5.5)], .05, 3), 28); B(TRIM, x - .56, F0 + 5.5, -Z - 2.96, x + .56, F0 + 5.68, -Z - 1.84, .04, 0); hit(x - .38, F0, -Z - 2.78, x + .38, F0 + 5.5, -Z - 2.02)
    B(TRIM, -8.5, F0 + 5.66, -Z - 3.1, 8.5, F0 + 6.4, -Z, .06); plate(TRIM, [(-8.8, 0), (8.8, 0), (0, 2.9)], .5, (0, F0 + 6.4, -Z - 2.75), b=.05); plate(w, [(-7.2, .3), (7.2, .3), (0, 2.45)], .1, (0, F0 + 6.4, -Z - 3.03), b=.02); lathe(GOLD, (0, F0 + 7.5, -Z - 3.14), rnd([(0, 0), (.5, 0), (.5, .06), (0, .08)], .01, 2), 34, (-pi / 2, 0, 0)); [slope(ROOFB, *q, 1.2 if 0 else F0 + 6.4, F0 + 9.35, 0, .2) for q in ((-8.9, -Z - 3.1, 0, -Z + .1), (8.9, -Z - 3.1, 0, -Z + .1))]; board("HOMETOWN TOWN HALL", INK, GOLD, 0, F0 + 6.03, -Z - 3.14, 10.6, .62, .58)
    [(B(STONEW, s * 9.6 - .8, 0, -Z - 4.8, s * 9.6 + .8, .9, -Z - 3.2, .08), [sph([LEAFM, LEAFL][i % 2], (s * 9.6 + math.sin(i * 2.4) * .45, 1.1, -Z - 4 + math.cos(i * 2.4) * .45), .38, .9, seg=12) for i in range(5)]) for s in (-1, 1)]
    # the clock tower
    t0 = top + 1.6; room(w, -3, -Z + .4, 3, -Z + 6.4, t0, 8.6, inner=None); B(TRIM, -3.35, t0 + 3.2, -Z + .05, 3.35, t0 + 3.55, -Z + 6.75, .06, 0); hit(-3, t0, -Z + .4, 3, t0 + 8.6, -Z + 6.4); cz = -Z + 3.4
    for x, z, a in ((0, -Z + .35, 0), (0, -Z + 6.45, pi), (-3.05, cz, pi / 2), (3.05, cz, -pi / 2)): k = len(PARTS); cyl(GOLD, (0, 0, 0), 2.0, .22, "z", .06, 48); cyl(N_W, (0, 0, -.06), 1.76, .2, "z", .02, 48); [box(INK, (math.sin(t * pi / 6) * 1.48, math.cos(t * pi / 6) * 1.48, -.17), (.1, .28 if t % 3 else .44, .03), .01, (0, 0, -t * pi / 6)) for t in range(12)]; cyl(GOLD, (0, 0, -.26), .15, .06, "z", .02, 16); turned(k, move((x, t0 + 6, z), (0, a, 0)))
    y = t0 + 8.6; B(TRIM, -3.5, y, -Z - .1, 3.5, y + .45, -Z + 6.9, .08); [cyl(TRIM, (x, y + 1.5, cz + z), .24, 2.1, seg=16) for x in (-2.8, 2.8) for z in (-2.8, 2.8)]; lathe(GOLD, (0, y + 1.0, cz), rnd([(0, 1.3), (.35, 1.25), (.6, .6), (.9, .12), (1.0, 0), (.88, 0)], .05, 3), 32); B(TRIM, -3.4, y + 2.5, -Z, 3.4, y + 2.85, -Z + 6.8, .06, 0); lathe(ROOFB, (0, y + 2.85, cz), [(4.75, 0), (3.0, 1.8), (1.45, 4.2), (.24, 7.2), (0, 7.3)], 4, (0, pi / 4, 0), smooth=10); flag(0, y + 9.6, cz, 3, RED)
def hallhand(): box(INK, (0, .5, 0), (.12, 1.0, .05), .02); box(INK, (0, 1.06, 0), (.2, .18, .05), .02, (0, 0, .785))
def guideboard():
    B(WALN, -1.32, 0, -.1, -1.2, 2.75, .1, .02); B(WALN, 1.2, 0, -.1, 1.32, 2.75, .1, .02); [B(BRASS, x - .16, 0, -.3, x + .16, .06, .3, .02, 0) for x in (-1.26, 1.26)]; B(WALN, -1.32, 2.62, -.1, 1.32, 2.78, .1, .03, 0); B(WALN, -1.32, .98, -.1, 1.32, 1.12, .1, .03, 0); B(M("#1b2340", .8), -1.22, 1.1, -.02, 1.22, 2.64, .06, .01); [sph(BRASS, (x, 2.84, 0), .075, seg=14) for x in (-1.26, 1.26)]; tube(BRASS, [(0, 2.76, 0), (0, 3.0, -.1), (0, 3.02, -.34)], .018, 8); lathe(BRASS, (0, 2.93, -.36), [(.12, 0), (.04, .1), (0, .1)], 18); sph(BULB, (0, 2.95, -.36), .06, seg=12)
def maptable():
    lathe(WALN, (0, 0, 0), rnd([(0, 0), (1.5, 0), (1.5, .12), (.7, .24), (.55, .62), (1.2, .74), (2.25, .78), (2.3, .9), (2.15, .92), (2.12, .84), (0, .84)], .03, 3), 60); ring(BRASS, (0, .92, 0), 2.23, .03, (pi / 2, 0, 0), seg=60, rs=8); [hit(math.cos(a) * 1.3 - .75, 0, math.sin(a) * 1.3 - .75, math.cos(a) * 1.3 + .75, .92, math.sin(a) * 1.3 + .75) for a in np.arange(8) * pi / 4]
def showcase():
    B(WALN, -.8, 0, -.5, .8, .85, .5, .04); B(BRASS, -.83, .83, -.53, .83, .88, .53, .015, 0); B(VELV, -.74, .86, -.44, .74, .9, .44, .01, 0); B(GLASS, -.78, .88, -.48, .78, 1.75, .48, .01); B(BRASS, -.8, 1.73, -.5, .8, 1.78, .5, .012, 0)
MAHOG = M("#5a2414", .2)
SHOW = "townhall hallhand guideboard maptable showcase".split()
if __name__ == "__main__":
    bad = []
    for n in sys.argv[3:] or SHOW:
        try: reset(); T_.here["b"], T_.here["r"] = [], []; globals()[n](); COL[n] = dict(b=T_.here["b"], r=T_.here["r"]); s = max(max(abs(c) for v in list(o.data.vertices) for c in v.co) for o, _, _ in PARTS); finish(n, floor=s > 1.2, ao=14, dist=min(2.6, .12 + s * .3), out=OUT, wide=60)
        except Exception as e: import traceback; bad.append(n); print("BAD", n, repr(e)[:200], traceback.format_exc()[-400:])
    pack(OUT, sys.argv[1]); json.dump({k: v for k, v in COL.items() if v["b"] or v["r"]}, open(sys.argv[2], "w"), separators=(",", ":")); print("size", os.path.getsize(sys.argv[1]), "bad", bad)
