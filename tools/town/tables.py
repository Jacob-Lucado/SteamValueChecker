# The game hall on the boardwalk and everything you play in it. Run: python3 tables.py <out file> <colliders.json> [names]
import build as T_; from far import *; from more import *; from build import *; from kit import *; import kit, sys, json, os, math
add = T_.add; B, S, P = T_.B, T_.S, T_.P; OUT, COL = {}, {}
NAVY, PLUM, LEM, PNK, CYA, CHR = M("#232a4d", .5, .2), M("#5a2ea6", .5), M("#ffd23f", .3, 0, .9), M("#ff5fa8", .3, 0, 1.0), M("#4fdcff", .3, 0, 1.0), M("#d5dcea", .18, .85)
MAPLE, OAKD, FELT, CARP = S(PLANK, "#e8bd7c", .22), S(PLANK, "#7a4a2a", .5), M("#1fae84", .95), S(PLASTER, "#7a62cf", .95)
def gamehall():
    X, Z, H = 20, 15, 7; B(DECK if 0 else CONCR, -X - 1, -.5, -Z - 4, X + 1, .1, Z + 1, .06); [cyl(M("#6d5138", .8), (x, -3.6, z), .34, 6.6, seg=14) for x in range(-20, 21, 8) for z in range(-17, 17, 8)]
    slab(CARP, -X + .2, -Z + .2, 6.9, Z - .2, .3, .2); slab(MAPLE, 6.9, -Z + .2, X - .2, Z - .2, .3, .2); ramp(-5, -Z - 1.2, 5, -Z, .1, .3, 1); w = S(PLASTER, "#7646c9"); inn = S(PLASTER, "#a793f0")
    room(w, -X, -Z, X, Z, .3, H, n=[(2, 7, .8, 5, "g"), (8.5, 13.5, .8, 5, "g"), (15, 25, 0, 5.2, "o"), (26.5, 31.5, .8, 5, "g"), (33, 38, .8, 5, "g")], e=[(3, 8, 1.4, 5, "g"), (10, 15, 1.4, 5, "g")], w=[(3, 8, 1.4, 5, "g")], inner=inn, trim=M("#ffffff", .5))
    # a roof you can see the beams of, with a strip of glass down the middle
    for i in range(6): x0, x1 = -X + i * 6.667, -X + (i + 1) * 6.667; B(M("#8f7fd6", .7), x0, H + .3, -Z - .6, x1, H + .55, -3, .03); B(M("#8f7fd6", .7), x0, H + .3, 3, x1, H + .55, Z + .6, .03); B(GLASS, x0 + .1, H + .75, -3.2, x1 - .1, H + .82, 3.2, .02, 0); B(TRIM, x0 - .08, H + .3, -3.3, x0 + .08, H + .95, 3.3, .03, 0)
    hit(-X, H + .3, -3, X, H + .8, 3); [B(M("#ffcf4a", .5), -X, H - .35 + dy, z - .16, X, H - .1 + dy, z + .16, .04, 0) for z in (-9, -3, 3, 9) for dy in (0, )]; parapet(w, -X, -Z, X, Z, H + .3, .9, cap=PNK)
    # the front: a big sign with pins and a ball on it
    B(NAVY, -9.5, 6, -Z - 1.0, 9.5, 10.2, -Z - .3, .2); text(LEM, "THE GAME ROOM", 2.6, (0, 8.45, -Z - 1.06), (0, pi, 0), .12); text(CYA, "POOL  BOWLING  DARTS  CHECKERS", .92, (0, 6.75, -Z - 1.06), (0, pi, 0), .08)
    for i in range(27): [sph(PNK if (i + j) % 2 else LEM, (-9.4 + i * .723, y, -Z - 1.05), .13, seg=10) for j, y in enumerate((6.05, 10.15))]
    k = len(PARTS); pinshape(1); turned(k, move((-12.4, 7.2, -Z - .7), (0, 0, .22), 8.5)); k = len(PARTS); pinshape(1); turned(k, move((12.4, 7.2, -Z - .7), (0, 0, -.22), 8.5)); sph(M("#ff3f7f", .12), (14.8, 8.2, -Z - .9), 1.15, seg=36); [sph(INK, (14.6 + dx, 8.5 + dy, -Z - 1.98), .14, seg=12) for dx, dy in ((0, 0), (.42, .08), (.16, .42))]
    # snack bar along the back
    B(PLUM, -6, .3, 9.6, 3.6, 1.4, 10.5, .06); B(WHITE_, -6.2, 1.4, 9.4, 3.8, 1.54, 10.7, .04, 0); [B(LEM, -6 + .1, y, 9.56, 3.5, y + .06, 9.6, .01, 0) for y in (.55, 1.2)]; B(NAVY, -6, .3, 14.1, 3.6, 3.2, 14.8, .05); [B(OAKD, -5.8, y, 13.7, 3.4, y + .07, 14.2, .02, 0) for y in (1.7, 2.4)]
    for i in range(18): c = [RED, YEL, TEAL, PINK, ORANGE, GREEN][i % 6]; cyl(c, (-5.5 + i * .5, 1.92 + (i % 2) * .7, 13.95), .11, .36, seg=14)
    B(CHR, -5.4, 1.54, 9.8, -4.4, 2.2, 10.4, .06, 0); B(RED, -2.2, 1.54, 9.8, -1.2, 2.5, 10.4, .08, 0); B(GLASS, -2.1, 1.8, 9.76, -1.3, 2.4, 9.82, .02, 0); [sph(M("#ffe39a", .8), (-1.7 + (i % 5 - 2) * .13, 1.86 + (i // 5) * .09, 9.95), .07, seg=8) for i in range(15)]; [cyl(WHITE_, (.2 + i * .34, 1.66, 10), .13, .22, seg=16, r2=.1) for i in range(5)]
    text(PNK, "SNACKS", 1.3, (-1.2, 4.3, 14.66), (0, pi, 0), .08); text(CYA, "DARTS", 1.1, (-19.64, 4.4, 4.5), (0, pi / 2 + pi, 0) if 0 else (0, -pi / 2 + pi, 0), .08); text(LEM, "TEN PINS", 1.7, (12.5, 5.2, 13.02), (0, pi, 0), .1)
    # lamps over the tables, a scoreboard wall over the lanes, seats for people watching
    for x, z in ((-15, -9), (-9, -9), (-15, -4.5), (-9, -4.5)): B(PLUM, x - .85, 2.75, z - .28, x + .85, 3.0, z + .28, .06, 0); B(M("#fff3cf", .4, 0, 2.2), x - .75, 2.72, z - .2, x + .75, 2.76, z + .2, .01, 0); [tube(IRON, [(x + d, 3, z), (x + d, H - .2, z)], .02, 5, curve=0) for d in (-.6, .6)]
    for x in (-13, -9): [(lampb(x, 3.3, z, .2)) for z in (3, 8)]
    B(NAVY, 7.6, .3, 13.05, 17.4, 6.6, 13.4, .06); [B(CYA if i % 2 else PNK, 8.1 + i * 2.2, 1.7, 12.98, 10.3 + i * 2.2 - .06, 3.9, 13.04, .02, 0) for i in range(0)]
    for i in range(4):
        x = 9.2 + i * 2.2; B(INK, x - .95, 5.9, 12.86, x + .95, 6.5, 13.05, .04, 0); text(CYA, f"LANE {i + 1}", .42, (x, 6.2, 12.84), (0, pi, 0), .02)
    [B(c, x, .3, -12.9, x + 2.6, .78, -12.1, .1) for x, c in ((8, PINK), (11.6, TEAL), (15.2, YEL))]; [B(c, x, .78, -12.98, x + 2.6, 1.4, -12.75, .08, 0) for x, c in ((8, PINK), (11.6, TEAL), (15.2, YEL))]
    [B(PNK if i % 2 else CYA, -X + .28, 6.4, -Z + .5 + i * 4.9, -X + .34, 6.5, -Z + 5.2 + i * 4.9, .01, 0) for i in range(6)]
    for i in range(5): [ring([PNK, CYA, LEM][(i + j) % 3], (-17 + i * 5.2, .305, -12 + j * 8), .5 + (i + j) % 3 * .25, .035, (pi / 2, 0, 0), seg=36, rs=4) for j in range(3)]
def pinshape(s=1):
    lathe(M("#fdfbf4", .16), (0, 0, 0), [(0, 0), (.027, 0), (.031, .01), (.052, .075), (.0605, .114), (.057, .16), (.036, .215), (.0235, .254), (.0275, .29), (.0325, .325), (.028, .355), (.014, .377), (0, .381)], 24, smooth=70); [ring(M("#e8202f", .3), (0, y, 0), r, .0042, (pi / 2, 0, 0), seg=26, rs=6) for y, r in ((.238, .0262), (.262, .0236))]
def pin(): pinshape()
def lane():
    W, L = .53, 13; B(MAPLE, -W, -.02, 0, W, .05, L + 1.3, .004); B(OAKD, -W, .046, -.05, W, .054, .04, .002, 0); [B(M("#4a4f6a", .35, .5), s * W if s > 0 else -W - .26, -.02, 0, (W + .26) if s > 0 else -W, .012, L + 1.4, .004, 0) for s in (-1, 1)]; [B(PLUM, s * (W + .26) - .05, -.02, 0, s * (W + .26) + .05, .1, L - .6, .02, 0) for s in (-1, 1)]; hit(-W - .3, -.02, 0, W + .3, .06, L + 1.4)
    [plate(OAKD, [(-.03, 0), (.03, 0), (0, .2)], .004, (x, .052, 3.4 + abs(x) * -1.2), (pi / 2, 0, 0), b=0) for x in (-.36, -.18, 0, .18, .36)]; [cyl(OAKD, (x, .052, 1.5), .012, .004, seg=10, b=0) for x in (-.36, -.24, -.12, .12, .24, .36)]
    [B(NAVY, s * (W + .42) - .16, 0, L - .8, s * (W + .42) + .16, 1.9, L + 1.9, .04) for s in (-1, 1)]; B(NAVY, -W - .58, 1.0, L - .8, W + .58, 1.9, L + 1.9, .06); B(PNK, -W - .5, 1.06, L - .84, W + .5, 1.12, L - .79, .01, 0); B(CYA, -W - .5, 1.78, L - .84, W + .5, 1.84, L - .79, .01, 0); B(INK, -W - .3, 0, L + 1.7, W + .3, 1, L + 1.85, .02); [sph([RED, TEAL, LEM, PINK, BLUE][i], (-.36 + i * .18, 1.45, L - .84), .085, seg=16) for i in range(5)]
    x = W + .57; B(PLUM, x - .22, 0, -2.6, x + .22, .55, -1.2, .1); B(CHR, x - .17, .55, -2.5, x + .17, .6, -1.3, .03, 0); [sph(c, (x, .7, -2.3 + i * .27), .115, seg=20) for i, c in enumerate([M("#ff3f7f", .1), M("#2fc7ff", .1), M("#ffb020", .1), M("#6fe08a", .1)])]; [B(MAPLE, -W - .26, -.001, -4.4, W + .26, .004, -.05, .001, 0)]
def bowlball(): sph(P(0, .08), (0, 0, 0), .115, seg=36); [cyl(INK, (dx, .105, dz), .014, .022, seg=12, b=0) for dx, dz in ((-.022, .0), (.022, .0), (0, .042))]
def pooltbl():
    B(OAKD, -1.36, .5, -.76, 1.36, .84, .76, .05); B(FELT, -1.23, .8, -.63, 1.23, .868, .63, .004, 0); k = S(PLANK, "#5b2f18", .28)
    for s in (-1, 1): # the long rails have a gap in the middle, the short ones don't
        for a, b in ((-1.14, -.065), (.065, 1.14)): B(k, a - .03, .84, s * .66 - .07, b + .03, .925, s * .66 + .1 * (1 if s > 0 else 1), .025, 0); plate(FELT, [(a, s * .6), (b, s * .6), (b + .03, s * .645), (a - .03, s * .645)], .036, (0, .89, 0), (pi / 2, 0, 0), b=.004)
        B(k, s * 1.26 - .07, .84, -.55, s * 1.26 + .1, .925, .55, .025, 0) if s > 0 else B(k, s * 1.26 - .1, .84, -.55, s * 1.26 + .07, .925, .55, .025, 0); plate(FELT, [(s * 1.2, -.54), (s * 1.2, .54), (s * 1.245, .57), (s * 1.245, -.57)], .036, (0, .89, 0), (pi / 2, 0, 0), b=.004)
    for x in (-1.235, 0, 1.235):
        for z in (-.64, .64): d = 0 if x else .012; zz = z + (d if z > 0 else -d); cyl(INK, (x, .8715, zz), .068, .006, seg=28, b=0); ring(CHR, (x, .925, zz + (.02 if z > 0 else -.02)), .083, .014, (pi / 2, 0, 0), seg=28, rs=8); cyl(INK, (x, .7, zz + (.03 if z > 0 else -.03)), .075, .28, seg=20)
    [cyl(WHITE_, (x, .9265, s * .712), .009, .003, seg=10, b=0) for x in (-.9, -.6, -.3, .3, .6, .9) for s in (-1, 1)]; [cyl(WHITE_, (s * 1.312, .9265, z), .009, .003, seg=10, b=0) for z in (-.3, 0, .3) for s in (-1, 1)]; cyl(WHITE_, (.6, .8685, 0), .008, .001, seg=10, b=0); cyl(WHITE_, (-.6, .8685, 0), .008, .001, seg=10, b=0); B(M("#e8fff4", .9), -.602, .868, -.6, -.598, .8686, .6, 0, 0)
    [lathe(OAKD, (x, 0, z), rnd([(0, 0), (.09, 0), (.1, .1), (.06, .18), (.11, .46), (.11, .54), (0, .54)], .02, 3), 20) for x in (-1.12, 1.12) for z in (-.54, .54)]
def cue(): # lies along -z, the tip at the front
    tube(S(PLANK, "#f0cf98", .3), [(0, 0, 0), (0, 0, .75)], .0065, 10, curve=0); lathe(M("#7a1f3d", .25), (0, 0, .74), [(.0068, 0), (.0135, .7), (.0135, .72), (0, .72)], 16, (pi / 2, 0, 0)); cyl(M("#4aa3d8", .8), (0, 0, -.004), .0062, .008, "z", 0, 12); ring(LEM, (0, 0, .75), .008, .0022, seg=16, rs=6)
def dartboard():
    B(OAKD, -.62, .95, -.05, .62, 2.35, .06, .04); B(M("#1d2036", .8), -.52, 1.03, -.09, .52, 2.27, -.04, .03, 0); cyl(INK, (0, 1.73, -.1), .235, .05, "z", .008, 60); order = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
    CR, BK, RD, GN = M("#f1e4c2", .85), M("#17171c", .85), M("#d8262f", .7), M("#17894a", .7); z = -.127
    for i in range(20):
        a0, a1 = (i - .5) * pi / 10, (i + .5) * pi / 10; dark = i % 2 == 0
        def seg(m, r0, r1, dz=0): pts = [(-math.sin(a) * r, math.cos(a) * r) for r, A in ((r0, (a0, (a0 + a1) / 2, a1)), (r1, (a1, (a0 + a1) / 2, a0))) for a in A]; plate(m, pts, .003, (0, 1.73, z + dz), b=0)
        seg(BK if dark else CR, .016, .099); seg(RD if dark else GN, .099, .107, -.0004); seg(BK if dark else CR, .107, .162); seg(RD if dark else GN, .162, .17, -.0004); a = i * pi / 10; text(WHITE_, str(order[i]), .032, (-math.sin(a) * .2, 1.73 + math.cos(a) * .2, z), (0, pi, 0), .002); tube(CHR, [(-math.sin(a0) * .016, 1.73 + math.cos(a0) * .016, z - .003), (-math.sin(a0) * .172, 1.73 + math.cos(a0) * .172, z - .003)], .0008, 4, curve=0)
    [ring(CHR, (0, 1.73, z - .003), r, .0009, seg=60, rs=4) for r in (.016, .099, .107, .162, .17)]; cyl(GN, (0, 1.73, z), .016, .005, "z", 0, 24); cyl(RD, (0, 1.73, z - .001), .0065, .006, "z", 0, 18); ring(M("#fff0c0", .4, 0, 2.0), (0, 1.73, -.13), .27, .012, seg=60, rs=8); B(WHITE_, -.6, .001, -2.42, .6, .006, -2.37, .001, 0)
def dart(): # the point at the front (-z)
    tube(CHR, [(0, 0, 0), (0, 0, .035)], .0012, 8, curve=0); tube(M("#c9a24a", .25, .8), [(0, 0, .035), (0, 0, .085)], .0036, 10, curve=0); tube(INK, [(0, 0, .085), (0, 0, .13)], .0022, 8, curve=0); [B(P(0, .4), min(0, dx), min(0, dy), .118, max(0, dx) + .0006, max(0, dy) + .0006, .158, 0, 0) for dx, dy in ((.02, 0), (-.02, 0), (0, .02), (0, -.02))]
def topper(w, d, m): B(m, -w, .7, -d, w, .76, d, .02); B(CHR, -w - .01, .7, -d - .01, w + .01, .73, d + .01, .01, 0); cyl(IRON, (0, .37, 0), .05, .68, seg=16); cyl(IRON, (0, .03, 0), .36, .05, seg=28); hit(-w, 0, -d, w, .76, d)
def fourgame():
    topper(.6, .42, S(PLANK, "#c48a55", .4)); b = M("#2a5cf0", .3); g = .115; w = 7 * g; h = 6 * g; [B(b, x - .012, .76, -.035, x + .012, .76 + h + .05, .035, .004, 0) for x in (-w / 2 - .02, w / 2 + .02)]; [B(b, x - .14, .76, -.12, x + .14, .8, .12, .01, 0) for x in (-w / 2, w / 2)]
    for s in (-1, 1):
        for x in range(7):
            for y in range(6): # a plate per cell with a round hole: eight pieces round it
                cx, cy = (x - 3) * g, .8 + (y + .5) * g; ring(b, (cx, cy, s * .026), g * .47, .0075, seg=24, rs=6); [plate(b, [(sx * g / 2, sy * g / 2), (sx * g / 2, sy * g * .17), (sx * g * .4, sy * g * .22), (sx * g * .31, sy * g * .31), (sx * g * .22, sy * g * .4), (sx * g * .17, sy * g / 2)], .008, (cx, cy, s * .026), b=0) for sx in (-1, 1) for sy in (-1, 1)]
    B(b, -w / 2, .78, -.03, w / 2, .8, .03, .004, 0)
def fourdisc(): cyl(P(0, .25), (0, 0, 0), .05, .024, "z", .005, 28); ring(P(0, .25), (0, 0, -.012), .034, .004, seg=24, rs=6); ring(P(0, .25), (0, 0, .012), .034, .004, seg=24, rs=6)
def checktable():
    topper(.56, .56, OAKD); g = .115; B(S(PLANK, "#4a2a18", .4), -.5, .76, -.5, .5, .775, .5, .006, 0); [B(M("#2f2540", .5) if (x + y) % 2 else M("#f3dfb8", .5), (x - 4) * g, .775, (y - 4) * g, (x - 3) * g, .7775, (y - 3) * g, 0, 0) for x in range(8) for y in range(8)]
def checker(): lathe(P(0, .3), (0, 0, 0), rnd([(0, 0), (.045, 0), (.045, .02), (.034, .02), (.032, .016), (0, .016)], .004, 3), 32)
def checkking(): checker(); k = len(PARTS); lathe(P(0, .3), (0, .02, 0), rnd([(0, 0), (.045, 0), (.045, .02), (0, .02)], .004, 3), 32); plate(LEM, [(-.024, -.012), (.024, -.012), (.028, .016), (.013, .002), (0, .022), (-.013, .002), (-.028, .016)], .004, (0, .042, 0), (pi / 2, 0, 0), b=.001)
SHOW = "gamehall lane pin bowlball pooltbl cue dartboard dart fourgame fourdisc checktable checker checkking".split()
if __name__ == "__main__":
    bad = []
    for n in sys.argv[3:] or SHOW:
        try: reset(); T_.here["b"], T_.here["r"] = [], []; globals()[n](); COL[n] = dict(b=T_.here["b"], r=T_.here["r"]); small = n in "pin bowlball cue dart fourdisc checker checkking".split(); finish(n, floor=n != "gamehall" and not small, ao=8, dist=.03 if small else 1.2 if n == "gamehall" else .4, out=OUT, wide=60)
        except Exception as e: import traceback; bad.append(n); print("BAD", n, repr(e)[:200], traceback.format_exc()[-300:])
    pack(OUT, sys.argv[1]); json.dump({k: v for k, v in COL.items() if v["b"] or v["r"]}, open(sys.argv[2], "w"), separators=(",", ":")); print("size", os.path.getsize(sys.argv[1]), "bad", bad)
