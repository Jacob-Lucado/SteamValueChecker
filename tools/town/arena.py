# The build arena: a deck out at sea with a grid on it, the pads that take you there, and its buttons. Run: python3 arena.py <out file> <colliders.json> [names]
import build as T_; from far import *; from more import *; from build import *; from kit import *; import kit, sys, json, os
add = T_.add; B, S, P = T_.B, T_.S, T_.P; OUT, COL = {}, {}
DK, DK2, EDGE_, GL, GP_, GY, STL = S(CONC, "#a9b8d6", .8), S(CONC, "#8fa0c4", .8), M("#26304a", .5, .4), M("#46e0ff", .3, 0, 1.0), M("#ff5fb0", .3, 0, 1.0), M("#ffd23f", .35, 0, .7), M("#8794ad", .4, .6)
def pit():
    W = 48
    for i in range(-3, 3):
        for j in range(-3, 3): B(DK if (i + j) % 2 else DK2, i * 16, -.9, j * 16, i * 16 + 16, 0, j * 16 + 16, .03, 0)
    hit(-W, -1.2, -W, W, 0, W); [B(M("#e6eeff", .6), x - .035, -.01, -W, x + .035, .012, W, 0, 0) for x in range(-44, 48, 4)]; [B(M("#e6eeff", .6), -W, -.01, z - .035, W, .012, z + .035, 0, 0) for z in range(-44, 48, 4)]
    [B(EDGE_, x0, -1.6, z0, x1, .55, z1, .08) for x0, z0, x1, z1 in ((-W - .8, -W - .8, W + .8, -W), (-W - .8, W, W + .8, W + .8), (-W - .8, -W, -W, W), (W, -W, W + .8, W))]
    [B(GL if k % 2 else GP_, x0, .5, z0, x1, .6, z1, .02, 0) for k, (x0, z0, x1, z1) in enumerate(((-W - .5, -W - .5, W + .5, -W - .3), (-W - .5, -W - .3, -W - .3, W + .3), (-W - .5, W + .3, W + .5, W + .5), (W + .3, -W - .3, W + .5, W + .3)))]
    ring(GY, (0, .02, 0), 9.8, .12, (pi / 2, 0, 0), seg=90, rs=6); ring(GL, (0, .02, 0), 7.2, .07, (pi / 2, 0, 0), seg=80, rs=6); [plate(GY, [(-.5, -4.6), (.5, -4.6), (.5, 3.2), (1.9, 3.2), (1.9, 4.6), (-1.9, 4.6), (-1.9, 3.2), (-.5, 3.2)], .04, (0, .01, 0), (-pi / 2, a, 0), b=0) for a in (pi / 4, -pi / 4)]
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 44, sz * 44; ring(GP_ if sx * sz > 0 else GL, (x, .03, z), 2.6, .1, (pi / 2, 0, 0), seg=50, rs=6); X_, Z_ = sx * 50.4, sz * 50.4; B(STL, X_ - 1.4, -18, Z_ - 1.4, X_ + 1.4, 9.4, Z_ + 1.4, .1); [B(EDGE_, X_ - 1.6, y, Z_ - 1.6, X_ + 1.6, y + .5, Z_ + 1.6, .06, 0) for y in (0, 4.4, 9.2)]; B(EDGE_, X_ - 2.2, 9.6, Z_ - 2.2, X_ + 2.2, 10.0, Z_ + 2.2, .08, 0); [sph(M("#ffffff", .2, 0, 1.4), (X_ + dx, 10.2, Z_ + dz), .35, .7, seg=14) for dx in (-1.2, 1.2) for dz in (-1.2, 1.2)]
    [tube(STL, [(x, -1, z), (x, -20, z)], .9, 14, curve=0) for x in (-30, 0, 30) for z in (-30, 0, 30)]; [tube(EDGE_, [(x, -2, z), (x + 15, -7, z), (x + 30, -2, z)], .28, 8, curve=0) for x in (-30, 0) for z in (-30, 0, 30)]
    B(EDGE_, -15, 3.4, W + .9, 15, 8.4, W + 1.7, .12); [B(STL, x - .3, -1, W + 1, x + .3, 3.6, W + 1.6, .05) for x in (-12, 0, 12)]; text(GY, "BUILD ARENA", 2.5, (0, 5.3, W + .84), (0, pi, 0), .16); text(GL, "NO COST. NO LIMIT. NO MERCY.", .82, (0, 4.05, W + .84), (0, pi, 0), .1); [B(GP_, -15.1, y, W + .82, 15.1, y + .12, W + .9, .02, 0) for y in (3.4, 8.28)]
def pitbtn(): # a big red button on a post
    B(EDGE_, -.55, 0, -.45, .55, 1.0, .45, .08); k = len(PARTS); B(STL, -.62, -.08, -.5, .62, .08, .5, .05); cyl(M("#ff3b4e", .25, 0, .5), (0, .16, 0), .3, .22, seg=36, b=.05); ring(GY, (0, .09, 0), .38, .045, (pi / 2, 0, 0), seg=36, rs=8); turned(k, move((0, 1.06, -.04), (.32, 0, 0))); text(WHITE_, "CLEAR", .24, (0, .62, -.47), (0, pi, 0), .02); text(GY, "BUILDS", .2, (0, .38, -.47), (0, pi, 0), .02); hit(-.55, 0, -.45, .55, 1.15, .45)
def pitpad(): # a glowing ring you step into
    cyl(EDGE_, (0, .1, 0), 1.7, .2, seg=48, b=.05); ring(GL, (0, .2, 0), 1.45, .06, (pi / 2, 0, 0), seg=56, rs=8); ring(GP_, (0, .2, 0), 1.0, .04, (pi / 2, 0, 0), seg=48, rs=8); [tube(STL, [(s * 1.6, 0, .2), (s * 1.6, 2.7, .2), (0, 3.5, .2)], .1, 10) for s in (-1, 1)]; B(EDGE_, -1.5, 2.5, .05, 1.5, 3.3, .35, .08, 0); text(GY, "BUILD ARENA", .36, (0, 2.9, .02), (0, pi, 0), .03); hit(-1.6, 0, -1.6, 1.6, .2, 1.6)
def pitback(): # and one to go home
    cyl(EDGE_, (0, .1, 0), 1.7, .2, seg=48, b=.05); ring(GY, (0, .2, 0), 1.45, .06, (pi / 2, 0, 0), seg=56, rs=8); [tube(STL, [(s * 1.6, 0, .2), (s * 1.6, 2.7, .2), (0, 3.5, .2)], .1, 10) for s in (-1, 1)]; B(EDGE_, -1.5, 2.5, .05, 1.5, 3.3, .35, .08, 0); text(GL, "BACK TO TOWN", .34, (0, 2.9, .02), (0, pi, 0), .03); hit(-1.6, 0, -1.6, 1.6, .2, 1.6)
SHOW = "pit pitbtn pitpad pitback".split()
if __name__ == "__main__":
    bad = []
    for n in sys.argv[3:] or SHOW:
        try: reset(); T_.here["b"], T_.here["r"] = [], []; globals()[n](); COL[n] = dict(b=T_.here["b"], r=T_.here["r"]); finish(n, floor=n != "pit", ao=10, dist=2, out=OUT, wide=60)
        except Exception as e: import traceback; bad.append(n); print("BAD", n, repr(e)[:200], traceback.format_exc()[-300:])
    pack(OUT, sys.argv[1]); json.dump({k: v for k, v in COL.items() if v["b"] or v["r"]}, open(sys.argv[2], "w"), separators=(",", ":")); print("size", os.path.getsize(sys.argv[1]), "bad", bad)
