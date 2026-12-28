# What people build their homes from: Quaternius' Medieval Village MegaKit (CC0) put together into ready walls, and our own modern, log and castle sets on the same grid.
# Every wall is 2 m wide and 3 m tall and stands on the edge of a 2 m square, with its outside facing -z. Run: python3 homes.py <glTF folder> <farm FBX-to-glb folder> <out folder>
import kits as KT; from kits import *
import os, json, sys, colorsys
SRC, FARM, DST = sys.argv[1:4]; OUT = {}; INFO = {}; TEXC = {}
W1, W2, W3 = S(PLANK, "#6e4a30", .8), S(PLANK, "#8a6040", .8), S(PLANK, "#553823", .82); ROCK = S(STONE, "#b3aca0", .92); CREAMW = S(PLASTER, "#f1e6d2", .9)
def gltf(f):
    j = json.load(open(f"{SRC}/{f}.gltf")); raw = [open(f"{SRC}/{b['uri']}", "rb").read() for b in j["buffers"]]
    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a["componentType"]]; k = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a["type"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", 0); sz = np.dtype(t).itemsize * k
        return np.frombuffer(raw[v["buffer"]], t, a["count"] * k, o).reshape(-1, k) if st in (0, sz) else np.array([np.frombuffer(raw[v["buffer"]], t, k, o + q * st) for q in range(a["count"])])
    out = []
    for n in j["nodes"]:
        if "mesh" not in n: continue
        t = np.array(n.get("translation", [0, 0, 0]))
        for p in j["meshes"][n["mesh"]]["primitives"]:
            V = acc(p["attributes"]["POSITION"]).astype(float) + t; F = acc(p["indices"]).reshape(-1, 3).astype(int); m = j["materials"][p["material"]]; tx = m.get("pbrMetallicRoughness", {}).get("baseColorTexture"); C = np.tile([.6, .6, .6], (len(F), 1)); uv = None
            if tx: T = KT.tex(f"{SRC}/{j['images'][j['textures'][tx['index']]['source']]['uri']}"); uv = acc(p["attributes"][f"TEXCOORD_{tx.get('texCoord', 0)}"])[F].mean(1); h, w = T.shape[:2]; C = T[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)] / 255
            out.append((V, F, C, m["name"][3:]))
    return out
def put(parts, paint="Plaster"):
    """puts pieces of the village set together. parts: [file, x, y, z] """
    for f, *p in parts:
        dx, dy, dz = (p + [0, 0, 0])[:3]
        for V, F, C, mt in gltf(f):
            V = (V + (dx, dy, dz)) * (-1, 1, -1); lum = C.mean(1); gr = [(F, None)]
            if mt.startswith("WoodTrim"): gr = [(F[k], q) for k, q in ((lum < .27, W3), ((lum >= .27) & (lum < .42), W1), (lum >= .42, W2)) if k.any()]
            for FF, q in gr:
                m = q or (S(PLASTER, "#ffffff", .9, 0, 0, 1) if mt == "Plaster" and paint == "Plaster" else CREAMW if mt == "Plaster" else S(STONE, "#ffffff", .92, 0, 0, 1) if mt == "UnevenBrick" and paint == "UnevenBrick" else S(STONE, "#b9ad9c", .92) if mt == "UnevenBrick" else S(SHINGLE, "#ffffff", .72, 0, 0, 1) if mt == "RoundTiles" and paint == "RoundTiles" else S(SHINGLE, "#b5563c", .75) if mt == "RoundTiles" else S(BRICK, "#a8553f", .9) if mt == "RedBrick" else S(BRICK, "#a79b8c", .92) if mt == "Brick" else ROCK if mt == "RockTrim" else IRON if mt == "MetalOrnaments" else GLASS if mt == "WindowGlass" else LEAFM)
                def mk(b, V=V, FF=FF):
                    ids = np.unique(FF); mp = {int(i): b.verts.new(V[i]) for i in ids}
                    for f_ in FF:
                        try: b.faces.new([mp[int(i)] for i in f_])
                        except ValueError: pass
                    bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=.001)
                add(bme(mk), m, smooth=36)
def piece(name, size, make, color=None, hits=None, ramps=(), ao=14, wide=60):
    reset(); make(); own = [list(h) for h in here["b"]]; rr = [list(h) for h in here["r"]]
    finish("hb_" + name, floor=size[1] > 1.2, ao=ao, dist=1.1, out=OUT, wide=wide); INFO["hb_" + name] = dict(s=size, b=own if hits is None else [list(h) for h in hits], r=[list(r) for r in (ramps or rr)], t=0, **(dict(c=color) if color else {}))
T = .2; SOLID = [(-1, 0, -.1, 1, 3, .14)]; WIN = [(-1, 0, -.1, 1, 3, .14)]; DOOR = [(-1, 0, -.1, -.52, 3, .14), (.52, 0, -.1, 1, 3, .14), (-1, 2.2, -.1, 1, 3, .14)]; w2 = [2, 3, .4]; CR, BR = "#f0e2c8", "#b9ad9c"
FLAT, ROUND = ("Window_Wide_Flat1", 0, 0, 0), ("Window_Wide_Round1", 0, 0, 0)
for s, K, pc, col in (("v", "Plaster", "Plaster", CR), ("b", "UnevenBrick", "UnevenBrick", BR)):
    W = f"Wall_{K}_"
    piece(f"{s}_wall", w2, lambda: put([(W + "Straight",)], pc), col, SOLID); piece(f"{s}_window", w2, lambda: put([(W + "Window_Wide_Flat",), FLAT], pc), col, WIN); piece(f"{s}_shutters", w2, lambda: put([(W + "Window_Wide_Flat",), FLAT, ("WindowShutters_Wide_Flat_Open",)], pc), col, WIN)
    piece(f"{s}_round", w2, lambda: put([(W + "Window_Wide_Round",), ROUND], pc), col, WIN); piece(f"{s}_small", w2, lambda: put([(W + "Window_Thin_Round",), ("Window_Thin_Round1",), ("WindowShutters_Thin_Round_Open",)], pc), col, WIN)
    piece(f"{s}_door", w2, lambda: put([(W + "Door_Flat",), ("DoorFrame_Flat_WoodDark",)], pc), col, DOOR); piece(f"{s}_arch", w2, lambda: put([(W + "Door_Round",), ("DoorFrame_Round_Brick" if s == "b" else "DoorFrame_Round_WoodDark",)], pc), col, DOOR)
piece("v_beams", w2, lambda: put([("Wall_Plaster_WoodGrid",)]), CR, SOLID); piece("v_corner", [.3, 3, .3], lambda: put([("Corner_ExteriorWide_Wood",)]), None, [(-.15, 0, -.15, .15, 3, .15)]); piece("b_corner", [.6, 3, .6], lambda: put([("Corner_Exterior_Brick",)]), None, [(-.2, 0, -.2, .2, 3, .2)])
piece("v_jetty", [2, 3, 1.3], lambda: put([("Overhang_Plaster_Short",)]), CR, [(-1, 0, -1.1, 1, 3, -.86), (-1, -.1, -1.1, 1, .02, .1)]); piece("b_jetty", [2, 3, 1.3], lambda: put([("Overhang_UnevenBrick_Short",)], "UnevenBrick"), BR, [(-1, 0, -1.1, 1, 3, -.86), (-1, -.1, -1.1, 1, .02, .1)])
def floor_(m, under=W3): return lambda: (box(m, (0, -.03, 0), (2, .06, 2), .004, seg=1), box(under, (0, -.11, 0), (2, .1, 2), .004, seg=1))
FL = [(-1, -.16, -1, 1, 0, 1)]
for n, m in dict(oak=S(PLANK, "#c08a52", .55), dark=S(PLANK, "#6b4630", .55), pale=S(PLANK, "#e6cda2", .55), tile=S(TILE, "#f1ece2", .3), checker=None, stone=S(STONE, "#a9a79f", .85), brick=S(BRICK, "#a8553f", .85), concrete=S(CONC, "#c4c7ce", .8), painted=S(PLANK, "#ffffff", .6, 0, 0, 1), grass=M("#6fae3c", .95)).items():
    piece(f"floor_{n}", [2, .16, 2], floor_(m) if m else (lambda: [box(M("#f2f2ee" if (i + j) % 2 else "#2b2d38", .25), (-.75 + i * .5, -.03, -.75 + j * .5), (.5, .06, .5), .003, seg=1) for i in range(4) for j in range(4)] + [box(W3, (0, -.11, 0), (2, .1, 2), .004, seg=1)]), "#7fb6d8" if n == "painted" else None, FL)
# roofs: how far they run is in the name. You can walk on every one.
for w, ls in ((4, (4, 6, 8)), (6, (6, 8, 10, 12, 14)), (8, (8, 10, 12, 14))):
    top = {4: 3.4, 6: 4.6, 8: 5.7}[w]; e = w / 2 + .45
    for l in ls: h = l / 2 + .8; piece(f"roof_{w}x{l}", [w + 1.4, top, l + 1.7], lambda: put([(f"Roof_RoundTiles_{w}x{l}",)], "RoundTiles"), "#b5563c", [], [(-e, -h, 0, h, -.3, top, 0), (e, -h, 0, h, -.3, top, 0)])
    piece(f"gable_{w}", [w + .7, top, .5], lambda: put([(f"Roof_Front_Brick{w}",)]), CR, [(-w / 2, 0, -.1, w / 2, top * .3, .14), (-w / 3, top * .3, -.1, w / 3, top * .55, .14), (-w / 6, top * .55, -.1, w / 6, top * .78, .14)])
piece("roof_tower", [5.6, 6.8, 5.4], lambda: put([("Roof_Tower_RoundTiles",)], "RoundTiles"), "#b5563c", [(-2.1, 0, -2.1, 2.1, 1.6, 2.1), (-1.2, 1.6, -1.2, 1.2, 3.4, 1.2), (-.5, 3.4, -.5, .5, 5.4, .5)])
piece("roof_dormer", [2, 2.7, 2.4], lambda: put([("Roof_Dormer_RoundTile",)], "RoundTiles"), "#b5563c", [(-1.8, 0, -1, 0, 2, 1)]); piece("roof_porch", [2.3, 1.2, 1.5], lambda: put([("Roof_Wooden_2x1",)]), None, [(-1.1, .1, -1.5, 1.1, .8, 0)]); piece("roof_little", [3.3, 2.3, 4.2], lambda: put([("Roof_2x4_RoundTile",)], "RoundTiles"), "#b5563c", [], [(-1.6, -2.1, 0, 2.1, -.3, 2.2, 0), (1.6, -2.1, 0, 2.1, -.3, 2.2, 0)])
piece("stairs", [1.8, 3, 4.6], lambda: put([("Stair_Interior_Solid", 0, 0, 2)]), None, [], [(-.88, -2.2, .88, 2.3, 0, 3, 1)]); piece("stairs_rail", [1.8, 4, 4.6], lambda: put([("Stair_Interior_Rails", 0, 0, 2)]), None, [(-.9, 1, 1.2, -.8, 3.6, 2.3), (.8, 1, 1.2, .9, 3.6, 2.3)], [(-.86, -2.2, .86, 2.3, 0, 3, 1)])
piece("steps", [2, 1, 2], lambda: put([("Stairs_Exterior_Straight",)]), None, [], [(-1, -1, 1, 1.05, 0, 1, 1)]); piece("landing", [2, 1, 2], lambda: put([("Stairs_Exterior_Platform",)]), None, [(-1, 0, -1, 1, 1, 1)])
piece("rail_cross", [2, 1.1, .2], lambda: put([("Balcony_Cross_Straight", 0, 0, -1)]), None, [(-1, 0, -.08, 1, 1.1, .08)]); piece("rail_spindle", [2, 1.1, .2], lambda: put([("Balcony_Simple_Straight", 0, 0, -1)]), None, [(-1, 0, -.08, 1, 1.1, .08)])
piece("chimney", [1, 3.2, 1], lambda: put([("Prop_Chimney",)]), None, [(-.45, 0, -.45, .45, 3.1, .45)]); piece("chimney_stone", [1, 3, 1], lambda: put([("Prop_Chimney2",)]), None, [(-.45, 0, -.45, .45, 3, .45)]); piece("crate", [1.1, 1.1, 1.1], lambda: put([("Prop_Crate",)]), None, [(-.5, 0, -.5, .5, 1.04, .5)]); piece("wagon", [2, 1.5, 4], lambda: put([("Prop_Wagon", 0, 0, 1.1)]), None, [(-.8, .4, -1.9, .8, 1.3, .9)])
piece("fence_wood", [2, .8, .1], lambda: put([("Prop_WoodenFence_Single",)]), None, [(-1, 0, -.07, 1, .8, .07)]); piece("fence_iron", [2, 2.9, .2], lambda: put([("Prop_MetalFence_Simple",)]), None, [(-1, 0, -.08, 1, 2.8, .08)]); piece("fence_fancy", [2, 2.9, .2], lambda: put([("Prop_MetalFence_Ornament",)]), None, [(-1, 0, -.08, 1, 2.8, .08)])
piece("beam_brace", [.2, 1.7, 2], lambda: put([("Prop_Support", 0, -1.2, -.9)])); piece("beam_arch", w2, lambda: put([("Wall_Arch",)]), None, [(-1, 0, -.06, -.8, 3, .06), (.8, 0, -.06, 1, 3, .06)])
# doors hang on the left and swing by themselves
piece("leaf_flat", [1.1, 2.1, .1], lambda: put([("Door_4_Flat",)]), None, []); piece("leaf_round", [1.1, 2.4, .1], lambda: put([("Door_4_Round",)]), None, []); piece("leaf_glass", [1.1, 2.1, .1], lambda: put([("Door_1_Flat",)]), None, [])
# ----- modern -----
PW = S(PLASTER, "#ffffff", .85, 0, 0, 1); IN = S(PLASTER, "#f5f1ea", .9); FR = M("#2b2f3a", .4, .3); SL = S(PLANK, "#b27a48", .6); WHI = M("#f7f7f4", .5)
def mw(holes, m=PW):
    # a wall with square holes: [x0, y0, x1, y1]
    xs = sorted({-1, 1, *[h[0] for h in holes], *[h[2] for h in holes]}); ys = sorted({0, 3, *[h[1] for h in holes], *[h[3] for h in holes]})
    for i in range(len(xs) - 1):
        run = None
        for j in range(len(ys) - 1):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            if any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in holes): continue
            box(m, (cx, cy, -.03), (xs[i + 1] - xs[i], ys[j + 1] - ys[j], .14), .002, seg=1); box(IN, (cx, cy, .08), (xs[i + 1] - xs[i], ys[j + 1] - ys[j], .08), .002, seg=1)
    for x0, y0, x1, y1 in holes:
        for a, b in (((x0 + .03, (y0 + y1) / 2, 0), (.06, y1 - y0, .26)), ((x1 - .03, (y0 + y1) / 2, 0), (.06, y1 - y0, .26)), (((x0 + x1) / 2, y1 - .03, 0), (x1 - x0, .06, .26))) + ((((x0 + x1) / 2, y0 + .03, 0), (x1 - x0, .06, .3)),) * (y0 > .02): box(FR, a, b, .008, seg=1)
pane = lambda x0, y0, x1, y1: box(GLASS, ((x0 + x1) / 2, (y0 + y1) / 2, 0), (x1 - x0, y1 - y0, .03), .002, seg=1); bars = lambda *L: [box(FR, (x, (y0 + y1) / 2, 0), (.05, y1 - y0, .08), .004, seg=1) for x, y0, y1 in L]
MC = "#f4f1ea"
piece("m_wall", w2, lambda: mw([]), MC, SOLID); piece("m_window", w2, lambda: (mw([(-.75, .9, .75, 2.4)]), pane(-.75, .9, .75, 2.4), bars((0, .9, 2.4))), MC, WIN); piece("m_strip", w2, lambda: (mw([(-.95, 1.8, .95, 2.5)]), pane(-.95, 1.8, .95, 2.5)), MC, WIN); piece("m_glass", w2, lambda: (mw([(-.98, .04, .98, 2.9)]), pane(-.98, .04, .98, 2.9), bars((0, .04, 2.9))), MC, WIN); piece("m_door", w2, lambda: mw([(-.55, 0, .55, 2.2)]), MC, DOOR)
piece("m_slats", w2, lambda: (mw([], M("#4a3526", .8)), [box(SL, (-.95 + i * .1357, 1.5, -.13), (.09, 2.98, .06), .008, seg=1) for i in range(15)]), None, SOLID); piece("m_stone", w2, lambda: mw([], S(STONE, "#8d9098", .9)), None, SOLID); piece("m_open", w2, lambda: (box(PW, (0, 2.8, 0), (2, .4, .24), .004, seg=1), 0), MC, [(-1, 2.6, -.12, 1, 3, .12)]); piece("m_corner", [.26, 3, .26], lambda: box(PW, (0, 1.5, 0), (.26, 3, .26), .012, seg=2), MC, [(-.13, 0, -.13, .13, 3, .13)])
piece("m_garage", w2, lambda: (mw([(-.94, 0, .94, 2.5)]), [box(WHI, (0, .26 + i * .5, -.02), (1.84, .47, .07), .02, seg=2) for i in range(5)]), MC, SOLID); piece("m_leaf", [1, 2.1, .06], lambda: (box(M("#ffffff", .4, 0, 0, 1), (-.5, 1.09, 0), (.98, 2.12, .05), .012, seg=2), box(STEEL, (-.86, 1.05, -.06), (.03, .5, .03), .008, seg=2), box(STEEL, (-.86, 1.05, .06), (.03, .5, .03), .008, seg=2)), "#e8413c", [])
RF = S(CONC, "#8f949e", .9); piece("m_roof", [2, .3, 2], lambda: (box(RF, (0, .13, 0), (2, .1, 2), .003, seg=1), box(IN, (0, .04, 0), (2, .08, 2), .003, seg=1)), None, [(-1, 0, -1, 1, .18, 1)]); piece("m_eave", [2, .5, 1], lambda: (box(PW, (0, .2, -.5), (2, .4, .16), .01, seg=2), box(RF, (0, .13, -.2), (2, .1, .5), .003, seg=1), box(SL, (0, .03, -.24), (2, .06, .42), .003, seg=1)), MC, [(-1, 0, -.58, 1, .4, -.4), (-1, 0, -.5, 1, .18, .05)]); piece("m_eave_corner", [1, .5, 1], lambda: (box(PW, (-.25, .2, -.5), (.66, .4, .16), .01, seg=2), box(PW, (-.5, .2, -.21), (.16, .4, .58), .01, seg=2), box(RF, (-.2, .13, -.2), (.5, .1, .5), .003, seg=1), box(SL, (-.2, .03, -.2), (.5, .06, .5), .003, seg=1)), MC, [(-.58, 0, -.58, .08, .4, .08)])
piece("m_rail", [2, 1.1, .1], lambda: (box(GLASS, (0, .55, 0), (1.94, .96, .03), .002, seg=1), box(STEEL, (0, 1.07, 0), (2, .06, .08), .015, seg=2), [box(STEEL, (x, .53, 0), (.06, 1.06, .06), .01, seg=2) for x in (-.97, .97)]), None, [(-1, 0, -.05, 1, 1.1, .05)]); piece("m_stairs", [1.6, 3, 4.6], lambda: ([box(SL, (0, .17 + i * .2, -2.05 + i * .295), (1.5, .08, .36), .012, seg=2) for i in range(15)], box(FR, (0, 1.36, .05), (.18, .16, 5.1), .01, (-.596, 0, 0), seg=1)), None, [], [(-.75, -2.2, .75, 2.3, 0, 3, 1)]); piece("m_column", [.4, 3, .4], lambda: box(PW, (0, 1.5, 0), (.36, 3, .36), .02, seg=2), MC, [(-.18, 0, -.18, .18, 3, .18)])
piece("m_pergola", [2, 2.9, 2], lambda: ([box(FR, (x, 1.35, z), (.12, 2.7, .12), .01, seg=2) for x in (-.94, .94) for z in (-.94, .94)], [box(FR, (0, 2.74, z), (2, .12, .12), .01, seg=2) for z in (-.94, .94)], [box(SL, (-.86 + i * .286, 2.85, 0), (.07, .13, 2.1), .01, seg=2) for i in range(7)]), None, [(x - .08, 0, z - .08, x + .08, 2.7, z + .08) for x in (-.94, .94) for z in (-.94, .94)])
WAT = M("#3fc0ea", .05, .1, .15); piece("m_pool", [2, .1, 2], lambda: (box(S(TILE, "#dff4fb", .3), (0, .03, 0), (2, .06, 2), .003, seg=1), box(WAT, (0, .07, 0), (2, .04, 2), .003, seg=1)), None, []); piece("m_pool_edge", [2, .3, .4], lambda: box(S(TILE, "#f4f1ea", .4), (0, .13, 0), (2, .26, .4), .03, seg=2), None, [(-1, 0, -.2, 1, .26, .2)])
# ----- log cabin -----
LG = [M("#a06c3c", .85), M("#93602f", .85), M("#aa7644", .85)]; LE = M("#e0b47c", .8)
def logs(holes):
    for i in range(10):
        y = .15 + i * .3; cuts = [(-1.0, 1.0)]
        for x0, y0, x1, y1 in holes:
            if y0 - .05 < y < y1 + .05: cuts = [(-1.0, x0), (x1, 1.0)]
        for a, b in cuts: cyl(LG[i * 7 % 3], ((a + b) / 2, y, 0), .165, b - a, "x", b=.006, seg=14)
    for x0, y0, x1, y1 in holes: [box(W2, q, d, .012, seg=2) for q, d in (((x0, (y0 + y1) / 2, 0), (.1, y1 - y0 + .1, .4)), ((x1, (y0 + y1) / 2, 0), (.1, y1 - y0 + .1, .4)), (((x0 + x1) / 2, y1, 0), (x1 - x0 + .1, .1, .4))) + ((((x0 + x1) / 2, y0, 0), (x1 - x0 + .1, .1, .44)),) * (y0 > .02)]
piece("l_wall", w2, lambda: logs([]), None, SOLID); piece("l_window", w2, lambda: (logs([(-.6, 1.05, .6, 2.25)]), pane(-.6, 1.05, .6, 2.25), [box(W2, q, d, .006, seg=1) for q, d in (((0, 1.65, 0), (.06, 1.2, .07)), ((0, 1.65, 0), (1.2, .06, .07)))]), None, WIN); piece("l_door", w2, lambda: logs([(-.56, 0, .56, 2.2)]), None, DOOR)
piece("l_corner", [.7, 3, .7], lambda: [(cyl(LG[i % 3], (0, .15 + i * .3, 0), .165, .66, "x", b=.01, seg=14), cyl(LG[(i + 1) % 3], (0, .15 + i * .3 + .0, 0), .16, .66, "z", b=.01, seg=14)) for i in range(10)], None, [(-.2, 0, -.2, .2, 3, .2)]); piece("l_porch", [2, 3, 2], lambda: ([cyl(LG[0], (x, 1.4, -.85), .13, 2.8, b=.01, seg=14) for x in (-.85, .85)], cyl(LG[1], (0, 2.8, -.85), .13, 2.1, "x", b=.01, seg=14), box(S(PLANK, "#8a5a36", .8), (0, 3.0, 0), (2.1, .1, 2.1), .01, (.12, 0, 0), seg=1)), None, [(-1, 0, -.98, -.72, 2.8, -.72), (.72, 0, -.98, 1, 2.8, -.72), (-1, 2.9, -1, 1, 3.1, 1)])
# ----- castle -----
CS, CS2 = S(STONE, "#ffffff", .92, 0, 0, 1), S(STONE, "#8b8c94", .92); GC = "#b4b2ac"
def cw(holes, m=CS):
    xs = sorted({-1, 1, *[h[0] for h in holes], *[h[2] for h in holes]}); ys = sorted({0, 3, *[h[1] for h in holes], *[h[3] for h in holes]})
    [box(m, ((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2, 0), (xs[i + 1] - xs[i], ys[j + 1] - ys[j], .44), .003, seg=1) for i in range(len(xs) - 1) for j in range(len(ys) - 1) if not any(h[0] < (xs[i] + xs[i + 1]) / 2 < h[2] and h[1] < (ys[j] + ys[j + 1]) / 2 < h[3] for h in holes)]; box(CS2, (0, .14, -.24), (2, .28, .1), .02, seg=2)
FAT = [(-1, 0, -.22, 1, 3, .22)]
piece("c_wall", w2, lambda: cw([]), GC, FAT); piece("c_slit", w2, lambda: (cw([(-.12, .9, .12, 2.2)]), box(CS2, (0, .86, -.24), (.5, .1, .1), .01, seg=1)), GC, FAT); piece("c_window", w2, lambda: (cw([(-.5, 1, .5, 2.3)]), pane(-.5, 1, .5, 2.3), [box(IRON, (x, 1.65, 0), (.04, 1.3, .05), .004, seg=1) for x in (-.25, 0, .25)], [box(CS2, (0, y, -.24), (1.3, .14, .12), .02, seg=2) for y in (.93, 2.37)]), GC, FAT); piece("c_door", w2, lambda: (cw([(-.55, 0, .55, 2.25)]), [box(CS2, (x, 1.12, -.24), (.18, 2.25, .1), .02, seg=2) for x in (-.64, .64)], box(CS2, (0, 2.36, -.24), (1.5, .24, .12), .02, seg=2)), GC, [(-1, 0, -.22, -.55, 3, .22), (.55, 0, -.22, 1, 3, .22), (-1, 2.25, -.22, 1, 3, .22)])
piece("c_top", [2, 1, .5], lambda: (box(CS, (0, .25, 0), (2, .5, .44), .003, seg=1), [box(CS, (x, .75, 0), (.56, .52, .44), .03, seg=2) for x in (-.5, .5)]), GC, [(-1, 0, -.22, 1, 1, .22)]); piece("c_corner", [.8, 3, .8], lambda: (box(CS, (0, 1.5, 0), (.7, 3, .7), .03, seg=2), box(CS2, (0, .14, 0), (.82, .28, .82), .02, seg=2)), GC, [(-.35, 0, -.35, .35, 3, .35)]); piece("c_corner_top", [.9, 1.3, .9], lambda: (box(CS2, (0, .1, 0), (.9, .2, .9), .02, seg=2), box(CS, (0, .7, 0), (.7, 1, .7), .04, seg=2), lathe(S(SHINGLE, "#3f63b5", .7), (0, 1.2, 0), [(.62, 0), (0, 1.1)], 4, (0, pi / 4, 0), smooth=10)), GC, [(-.4, 0, -.4, .4, 1.4, .4)])
piece("c_gate", [4, 4, .7], lambda: (box(CS, (-1.7, 1.9, 0), (.6, 3.8, .6), .02, seg=2), box(CS, (1.7, 1.9, 0), (.6, 3.8, .6), .02, seg=2), box(CS, (0, 3.5, 0), (3.2, .9, .6), .02, seg=2), [box(CS, (-1.7 + i * .85, 4.15, 0), (.5, .5, .6), .03, seg=2) for i in range(5)], [box(IRON, (-1.2 + i * .4, 2.85, 0), (.07, .6, .07), .006, seg=1) for i in range(7)]), GC, [(-2, 0, -.3, -1.4, 4, .3), (1.4, 0, -.3, 2, 4, .3), (-1.4, 3, -.3, 1.4, 4.4, .3)])
# ----- whole farm buildings -----
if os.path.isdir(FARM):
    for f in sorted(os.listdir(FARM)):
        L = KT.glb(f"{FARM}/{f}"); A = np.vstack([q[0] for q in L]); lo, hi = A.min(0), A.max(0); sz = hi - lo; n = f[:-4]; want = dict(barn=9, bigbarn=11, smallbarn=6, openbarn=9, chickencoop=4, silo=7, silo_house=9, towerwindmill=11, watertower=8, well=2.6, windmill=9, fence=1.2, fence2=1.2).get(n.replace("-", "_"), 6); s = want / (sz[1] if want > 6.5 and sz[1] > sz[0] else max(sz[0], sz[2])); g = {}
        for V, F, C, _ in L:
            V = (V - ((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2)) * (-s, s, -s); q = np.round(C * 20).astype(int)
            for t in np.unique(q, axis=0): g.setdefault(tuple(t), []).append((V, F[(q == t).all(1)], C[(q == t).all(1)].mean(0)))
        pts = np.vstack([KT.points((V - ((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2)) * (-s, s, -s), F, .3) for V, F, C, _ in L]); bx = KT.boxes(pts, s); bx = KT.boxes2(pts, max(.6, sz.max() * s / 12)) if bx == "more" else bx
        def mk_(g=g, s=s):
            for t, gl in g.items():
                h, sa, v = colorsys.rgb_to_hsv(*gl[0][2]); x = KT.hexs(gl[0][2]); m = S(PLANK, x, .85) if sa > .3 and (h < .13 or h > .95) else S(METAL, x, .5, .3) if sa < .15 and "silo" in n else M(x, .8)
                def mk(b, gl=gl):
                    for V, F, _ in gl:
                        mp = {int(i): b.verts.new(V[i]) for i in np.unique(F)}
                        for f_ in F:
                            try: b.faces.new([mp[int(i)] for i in f_])
                            except ValueError: pass
                    bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=.002)
                add(bme(mk), m, smooth=30)
        piece("farm_" + n.replace("-", "_"), [round(float(v * s), 2) for v in sz], mk_, None, bx[:60])
pack(OUT, f"{DST}/kit_hb.bin"); json.dump(INFO, open(f"{DST}/kit_hb.json", "w"), separators=(",", ":")); print("KIT hb", len(INFO), os.path.getsize(f"{DST}/kit_hb.bin"))
