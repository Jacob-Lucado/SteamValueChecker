# Downtown: three buildings from Quaternius' Downtown City MegaKit (CC0), in Hometown's own materials. Run: python3 city.py <out file> <colliders.json> [names]
import more as M_; import build as T_; from more import *; from build import *; from kit import *; import kit, sys, json, os, bmesh
add = T_.add; B, S, P = T_.B, T_.S, T_.P; OUT, COL = {}, {}; BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "base", "city")
BR, CRE, IRN, DRK, GRN, GLS = S(BRICK, "#ffffff", .9, 0, 0, 1), M("#f0e4cc", .7), M("#59627c", .5, .35), M("#2f3548", .45, .3), M("#3f8f7a", .5, .2), M("#22344e", .08, .5)
MAP = dict(MI_RedBrick=BR, MI_RedBrick_Pale=BR, MI_Trim=CRE, MI_Trim_MetalConcrete=IRN, MI_Trim_Dark=DRK, MI_Trim_Green=GRN, MI_Glass=GLS, MI_InteriorWall=M("#e8c79a", .8, 0, .12), MI_InteriorFloor=M("#8a5e3a", .7), MI_Asphalt=M("#4a5064", .9), MI_Concrete=S(CONC, "#b8bcc8"), MI_Ornaments=M("#aeb6c6", .5, .4), MI_FakeInterior_1=M("#ffd08a", .7, 0, .55), MI_FakeInterior_2=M("#ffbf7a", .7, 0, .5), MI_FakeInterior_3=M("#a8d8ff", .7, 0, .45), MI_FakeInterior_4=M("#ff9fd0", .7, 0, .5))
def kit_(name, keep, metal=None):
    j = json.load(open(os.path.join(BASE, name + ".gltf"))); raw = open(os.path.join(BASE, j["buffers"][0]["uri"]), "rb").read()
    def acc(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a["componentType"]]; k = dict(SCALAR=1, VEC2=2, VEC3=3)[a["type"]]; return np.frombuffer(raw, t, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    L = [(j["materials"][p["material"]]["name"], acc(p["attributes"]["POSITION"]).astype(float), acc(p["indices"]).reshape(-1, 3)) for m in j["meshes"] for p in m["primitives"]]; W = np.vstack([q[1] for q in L if "Brick" in q[0]]); cx, cz = (W[:, 0].min() + W[:, 0].max()) / 2, (W[:, 2].min() + W[:, 2].max()) / 2
    for n, V, F in L:
        V = (V - (cx, 0, cz)) * (-1, 1, -1)
        def mk(b, V=V, F=F):
            vs = [b.verts.new(q) for q in V]
            for f in F:
                try: b.faces.new([vs[int(i)] for i in f])
                except ValueError: pass
            bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=.002)
        r = keep if len(F) > 3000 else 1; add(bme(mk), (metal or IRN) if n == "MI_Trim_MetalConcrete" else MAP[n], smooth=.5, mods=[("DECIMATE", dict(ratio=r))] if r < 1 else ())
    A = np.vstack([q[1] for q in L]) - (cx, 0, cz); return (W[:, 0].max() - W[:, 0].min()) / 2, (W[:, 2].max() - W[:, 2].min()) / 2, A[:, 1].max()
def roof(w, d, h, sign, c):
    B(M("#7a8498", .5, .4), -1.6, h - .6, .4, .2, h + .9, 2.2, .08); cyl(IRON, (2.4, h + .9, 1.8), 1.1, 2.2, seg=26, b=.06); lathe(IRON, (2.4, h + 2, 1.8), [(1.2, 0), (0, .8)], 26); [tube(IRON, [(2.4 + math.cos(a) * .9, h - .6, 1.8 + math.sin(a) * .9), (2.4 + math.cos(a) * .9, h, 1.8 + math.sin(a) * .9)], .08, 6, curve=0) for a in (.8, 2.4, 3.9, 5.5)]
    k = len(PARTS); box(INK, (0, 0, 0), (len(sign) * .78 + .8, 1.7, .22), .08); text(c, sign, 1.25, (0, 0, -.14), (0, pi, 0), .06); turned(k, move((0, h + 1.6, -d + .5))); [tube(IRON, [(x, h - .3, -d + .6), (x, h + .9, -d + .6)], .06, 6, curve=0) for x in (-1.6, 1.6)]
def neon(w, d, c, y=4.4): [B(c, *q, .02, 0) for q in ((-w - .06, y, -d - .16, w + .06, y + .12, -d - .04), (-w - .16, y, -d, -w - .04, y + .12, d), (w + .04, y, -d, w + .16, y + .12, d))]
def shell(w, d, h): hit(-w, -1, -d, w, h, d)
def block_a(): w, d, h = kit_("Building_Large_2", .3); neon(w, d, N_C, 4.9); roof(w, d, h - .8, "GRAND HOTEL", N_Y); shell(w, d, h)
def block_b(): w, d, h = kit_("Building_Medium_2_001", .42, CRE); neon(w, d, N_P, 5); roof(w, d, h - .8, "RECORDS", N_P); shell(w, d, h)
def block_c(): w, d, h = kit_("Building_Small_1", .4, CRE); neon(w, d, N_Y, 4.6); roof(w, d, h - .8, "LOFTS", N_C); shell(w, d, h)
SHOW = "block_a block_b block_c".split()
if __name__ == "__main__":
    bad = []
    for n in sys.argv[3:] or SHOW:
        try: reset(); T_.here["b"], T_.here["r"] = [], []; globals()[n](); COL[n] = dict(b=T_.here["b"], r=T_.here["r"]); s = max(max(abs(c) for v in list(o.data.vertices) for c in v.co) for o, _, _ in PARTS); finish(n, floor=s > 1.2 and n[:3] not in ("sky", "rai"), ao=14, dist=min(2.6, .12 + s * .3), out=OUT, wide=60)
        except Exception as e: import traceback; bad.append(n); print("BAD", n, repr(e)[:200], traceback.format_exc()[-260:])
    pack(OUT, sys.argv[1]); json.dump({k: v for k, v in COL.items() if v["b"] or v["r"]}, open(sys.argv[2], "w"), separators=(",", ":")); print("size", os.path.getsize(sys.argv[1]), "bad", bad)
