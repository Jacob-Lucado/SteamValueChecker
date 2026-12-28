# Whole packs of models in Hometown's own materials: Kenney's (kenney.nl), Kay Lousberg's platformer set (kaylousberg.com), Ankers Assets' household and construction sets (ankersassets.itch.io), all CC0, and VNB-Leo's home set.
# The FBX and OBJ ones go through Blender into .glb first (fbx2glb.py). Run: python3 kits.py <pack folder> <out folder> [kit ...]
# Each kit is a file of its own, and the browser only fetches the ones an island uses.
import more as M_; import build as T_; from more import *; from build import *; from kit import *
import kit, sys, json, os, glob, struct, bmesh, colorsys
from PIL import Image
add = T_.add
# short name: folder, size, what gets a pattern, how shiny
KITS = dict(sw=("swords-kit", .066), cs=("castle-kit", 5), gy=("graveyard-kit", 2.4), dg=("mini-dungeon", 4), gf=("minigolf-kit", 3), sv=("survival-kit", 4), wc=("watercraft-pack", 1.5), cr=("car-kit", 1.7), md=("modular-buildings", 5), bk=("building-kit", 1.3), fd=("food-kit", 1), hh=("household", .22), hs=("vnb", 1.3), cn=("construction", .85), ar=("arena", 1.3), pf=("platformer", 1))
WALL = dict(painting=1.35, poster=1.3, mirror_b=1.2, wall_shelf=1.35, wall_light=1.7, clock=1.8, towel_holder=.8, ceiling=2.55)
FLIP = {"cr", "wc"}
def glb(f):
    d = open(f, "rb").read(); n = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + n]); raw = d[28 + n:]
    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a["componentType"]]; k = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a["type"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", 0); sz = np.dtype(t).itemsize * k
        return np.frombuffer(raw, t, a["count"] * k, o).reshape(-1, k) if st in (0, sz) else np.array([np.frombuffer(raw, t, k, o + q * st) for q in range(a["count"])])
    out = []
    def walk(i, M):
        nd = j["nodes"][i]; L = np.eye(4)
        if "matrix" in nd: L = np.array(nd["matrix"], float).reshape(4, 4).T
        else:
            if "scale" in nd: L[:3, :3] = np.diag(nd["scale"])
            if "rotation" in nd: x, y, z, w = nd["rotation"]; L[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) @ L[:3, :3]
            if "translation" in nd: L[:3, 3] = nd["translation"]
        M = M @ L
        if "mesh" in nd:
            for p in j["meshes"][nd["mesh"]]["primitives"]:
                V = acc(p["attributes"]["POSITION"]).astype(float) @ M[:3, :3].T + M[:3, 3]; F = acc(p["indices"]).reshape(-1, 3).astype(int); m = j["materials"][p["material"]] if "material" in p else {}; pb = m.get("pbrMetallicRoughness", {}); tx = pb.get("baseColorTexture")
                if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
                if tx is not None and "TEXCOORD_0" in p["attributes"]:
                    im = j["images"][j["textures"][tx["index"]]["source"]]; u = im.get("uri"); T = tex(os.path.join(os.path.dirname(f), u)) if u else tex(None, raw[j["bufferViews"][im["bufferView"]].get("byteOffset", 0):][:j["bufferViews"][im["bufferView"]]["byteLength"]]); uv = acc(p["attributes"]["TEXCOORD_0"]); uv = uv[F].mean(1); h, w = T.shape[:2]; C = T[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)] / 255
                else: b = pb.get("baseColorFactor", [.8, .8, .8, 1]); C = np.tile(np.array(b[:3]) ** (1 / 2.2), (len(F), 1))
                out.append((V, F, C, nd.get("name", "")))
        for c in nd.get("children", []): walk(c, M)
    for i in j["scenes"][0]["nodes"]: walk(i, np.eye(4))
    return out
TX = {}
def tex(p, raw=None):
    import io
    k = p or hash(raw)
    if k not in TX: TX[k] = np.asarray(Image.open(p if p else io.BytesIO(raw)).convert("RGB")).astype(float)
    return TX[k]
hexs = lambda c: "#%02x%02x%02x" % tuple(int(round(max(0, min(1, v)) * 255)) for v in c)
def look(k, name, c, big):
    """the material for one color of one model"""
    h, s, v = colorsys.rgb_to_hsv(*c); x = hexs(c); warm = .02 < h < .13; grey = s < .22; blue = .52 < h < .7 and s > .3; green = .25 < h < .5 and s > .25
    if k == "cs" and name.startswith(("tower", "wall", "stairs", "bridge-straight")) and "wood" not in name and warm and s < .62 and v > .35: return S(STONE, x, .92)
    if k == "cs": return S(SHINGLE, x, .75) if blue and big and "flag" not in name else S(STONE, x, .92) if warm and v > .8 and s < .42 else S(PLANK, x, .8) if warm and s > .42 and v < .95 else M(x, .8)
    if k == "gy":
        if any(q in name for q in ("lantern", "lightpost", "candle", "fire", "carved")) and warm and v > .85 and s > .35: return M(x, .5, 0, 1.6)
        return S(STONE, x, .92) if grey and big and ("crypt" in name or "wall" in name) else S(BRICK, x, .9) if "brick" in name and s > .4 else S(PLANK, x, .85) if warm and s > .4 and big else M(x, .85)
    if k == "dg": return M(x, .35, .7) if "coin" in name else S(STONE, x, .92) if warm and s < .5 and v > .7 and big else S(PLANK, x, .82) if warm and s >= .5 and big else M(x, .8)
    if k == "gf": return M(x, .95) if green else M(x, .55)
    if k == "sv": return S(METAL, x, .5, .5) if "metal" in name and (blue or grey) else S(PLANK, x, .85) if warm and s > .4 and big else M(x, .85)
    if k == "wc": return S(PLANK, x, .75) if warm and s > .4 and v < .92 and big and ("ship-large" in name or "ship-small" in name or "row" in name or "gate" not in name and "ramp" in name) else S(METAL, x, .55, .3) if "container" in name and s > .3 else M(x, .32, .05)
    if k == "cr": return M(x, .12, .1) if blue and s < .45 and v > .5 else M(x, .7) if v < .4 else M(x, .3, .55) if grey and v < .8 else M(x, .22, .12)
    if k == "md": return S(PLASTER, x, .9) if grey and v > .6 else S(SHINGLE, x, .8) if warm and "roof" in name or "house" in name and warm else M(x, .7)
    if k == "bk": return S(PLASTER, x, .9) if "wall" in name and grey else M(x, .7)
    if k == "hh": return S(PLANK, x, .7) if warm and s > .35 and v < .9 and big else M(x, .2, .55) if grey and v < .75 and any(q in name for q in ("sink", "oven", "kettle", "toaster", "pan", "fridge")) else M(x, .85) if any(q in name for q in ("sofa", "bed", "carpet", "curtain")) else M(x, .5)
    if k == "cn": return S(PLANK, x, .85) if warm and s > .35 and v < .9 and any(q in name for q in ("plank", "wood", "pallet", "spool", "box")) else S(METAL, x, .5, .4) if grey and big else M(x, .5)
    if k == "pf": return S(PLANK, x, .8) if "wood" in name else M(x, .35, .4) if grey and v < .8 else M(x, .32)
    if k == "ar": return S(BRICK if "8c" in x[:3] else STONE, x, .93) if not (h < .1 and s > .45) else M(x, .96)
    if k == "sw":
        if s > .5 and (.45 < h < .56 or h > .85 or h < .01) and v > .5: return M(x, .12, 0, .5)
        if .52 < h < .66 and v > .3: return M(hexs(colorsys.hsv_to_rgb(h, s * .38, min(1, v * 1.45))), .3, .35)
        return M(hexs(colorsys.hsv_to_rgb(h, s * .92, min(1, v * 1.18))), .32, .35) if warm and s > .5 and v > .45 else M(x, .8)
    return M(x, .55)
PAINTED = {"cr": lambda n: not any(q in n for q in ("ambulance", "police", "firetruck", "taxi", "debris", "wheel", "cone", "box")), "wc": lambda n: any(q in n for q in ("boat-speed", "boat-sail", "boat-row", "container", "boat-fan")), "md": lambda n: n.startswith("building"), "pf": lambda n: True, "hh": lambda n: n.startswith(("sofa", "chair", "bed", "bunk", "carpet", "curtain", "drawer", "cupboard", "shelf", "table", "desk", "lamp", "fridge", "triple", "rounded")), "hs": lambda n: n in ("radio", "puff", "outside-sofa", "outside-umbrella", "mailbox", "vase-1", "chair-outside")}
def boxes(P, s0, fine=None):
    """what you bump into: the surface in little cubes, joined into as few boxes as will do"""
    lo, hi = P.min(0), P.max(0); D = hi - lo
    if D[1] < .3 or D.max() < .5: return []
    r = fine or float(np.clip(D.max() / 22, .22, 1.1)); n = np.maximum(1, np.ceil(D / r).astype(int)); c = np.minimum(((P - lo) / r).astype(int), n - 1); key = c[:, 0] * 1000000 + c[:, 1] * 1000 + c[:, 2]; o = np.argsort(key); key, Q = key[o], P[o]; u, st = np.unique(key, return_index=True); mn, mx = np.minimum.reduceat(Q, st), np.maximum.reduceat(Q, st)
    cells = {(int(k // 1000000), int(k // 1000 % 1000), int(k % 1000)): [a, b] for k, a, b in zip(u, mn, mx)}
    # what's shut in on every side is solid all the way through
    out = []; left = dict(cells)
    ok = lambda q, top, bot: q in left and abs(left[q][1][1] - top) < .07 and abs(left[q][0][1] - bot) < r * .9
    for k in sorted(left, key=lambda q: (q[1], q[0], q[2])):
        if k not in left: continue
        x, y, z = k; top, bot = left[k][1][1], left[k][0][1]; x1 = x
        while ok((x1 + 1, y, z), top, bot): x1 += 1
        z1 = z
        while all(ok((i, y, z1 + 1), top, bot) for i in range(x, x1 + 1)): z1 += 1
        cs = [(i, y, j) for i in range(x, x1 + 1) for j in range(z, z1 + 1)]; a, b = np.min([left[q][0] for q in cs], 0), np.max([left[q][1] for q in cs], 0)
        for q in cs: del left[q]
        out.append([a, b, (x, x1, z, z1), y])
    # and up, where the same shape carries on
    out.sort(key=lambda q: (q[2], q[3])); up = []
    for a, b, f, y in out:
        if up and up[-1][2] == f and up[-1][3] + 1 == y and np.abs(up[-1][0][[0, 2]] - a[[0, 2]]).max() < .12 and np.abs(up[-1][1][[0, 2]] - b[[0, 2]]).max() < .12: up[-1][0], up[-1][1], up[-1][3] = np.minimum(up[-1][0], a), np.maximum(up[-1][1], b), y
        else: up.append([a, b, f, y])
    if len(up) > 60 and not fine: return "more"
    return [[round(float(v), 2) for v in (*a, *b)] for a, b, _, _ in up if (b - a).max() > .12]
def points(V, F, r):
    A, B_, C = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; L = np.maximum(np.linalg.norm(B_ - A, axis=1), np.maximum(np.linalg.norm(C - A, axis=1), np.linalg.norm(C - B_, axis=1))); out = []
    for i in range(len(F)): n = int(min(60, max(1, math.ceil(L[i] / r)))); a, b = np.meshgrid(np.arange(n + 1) / n, np.arange(n + 1) / n); k = a + b <= 1.0001; a, b = a[k][:, None], b[k][:, None]; out.append(A[i] * (1 - a - b) + B_[i] * a + C[i] * b)
    return np.vstack(out)
def model(k, f, part=None):
    name = part or os.path.basename(f)[:-4]; s = KITS[k][1]; L = glb(f)
    if k == "gf" and "windmill" in f: L = [(V - ((0, .957, -.45) if part else (0, 0, 0)), F, C, n) for V, F, C, n in L if (n == "blades") == bool(part)]
    if k in ("hh", "hs", "cn"): A = np.vstack([q[0] for q in L]); lo, hi = A.min(0), A.max(0); up = next((v for w, v in WALL.items() if name.replace("-", "_").startswith(w) and name != "alarm-clock"), 0) / s; L = [(V - ((lo[0] + hi[0]) / 2, lo[1] - up, (lo[2] + hi[2]) / 2), F, C, n) for V, F, C, n in L]
    if k == "sw": L = [(np.stack([V[:, 0], -V[:, 2], V[:, 1] + 2.4], 1), F, C, n) for V, F, C, n in L]  # lying in the hand, blade forward
    if k == "ar": L = [(V + (0, .07, 0), F, C, n) for V, F, C, n in L]  # the sand sits just over the ground
    reset(); tally = {}
    if k == "cr" and not name.startswith("wheel"): L = [q for q in L]
    Vs = np.vstack([q[0] for q in L]); size = (Vs.max(0) - Vs.min(0)) * s; big = size.max() > 1.6; pts = []; tris = 0; sg = -1
    groups = {}
    for V, F, C, nn in L:
        V = V * (sg * s, s, sg * s); q = np.round(C * 14).astype(int); A = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); tris += len(F); pts.append(points(V, F, .22 if k == "ar" else .16 if size.max() < 9 else .4))
        for t in np.unique(q, axis=0): m = (q == t).all(1); g = groups.setdefault(tuple(t), [[], np.zeros(3), 0.]); g[0].append((V, F[m])); g[1] = g[1] + (C[m] * A[m][:, None]).sum(0); g[2] += A[m].sum()
    paint = None
    if k in PAINTED and PAINTED[k](name):
        for t, g in sorted(groups.items(), key=lambda q: -q[1][2]):
            c = g[1] / max(g[2], 1e-9); h, sa, v = colorsys.rgb_to_hsv(*c)
            if k == "md":
                if v > .6 and sa < .3: paint = (c, h); break
                continue
            if sa > .42 and v > .35 and not (k == "wc" and .02 < h < .12 and "speed" not in name and "container" not in name): paint = (c, h); break
    for t, (gl, cs, ar) in groups.items():
        c = cs / max(ar, 1e-9)
        if ar <= 0: continue
        h, sa, v = colorsys.rgb_to_hsv(*c)
        if k == "md" and paint is not None and np.abs(c - paint[0]).max() < .1: mt = S(PLASTER if "tower" in name else SIDING, hexs(np.clip(np.array([1., 1, 1]) * min(1, v / max(paint[0]) ), 0, 1)), .85, 0, 0, 1)
        elif k != "md" and paint is not None and abs(h - paint[1]) < .045 and sa > .3: mt = M(hexs(np.clip(np.array([1., 1, 1]) * min(1, v / max(colorsys.rgb_to_hsv(*paint[0])[2], .01)), 0, 1)), .22 if k == "cr" else .35, .12 if k == "cr" else 0, 0, 1)
        else: mt = look(k, name, c, big)
        def mk(b, gl=gl):
            for V, F in gl:
                ids = np.unique(F); mp = {int(i): b.verts.new(V[i]) for i in ids}
                for f_ in F:
                    try: b.faces.new([mp[int(i)] for i in f_])
                    except ValueError: pass
            bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=.0012 * s)
        add(bme(mk), mt, smooth=34)
    P = np.vstack(pts); bx = [] if k == "fd" or any(q in name for q in ("grass", "patch", "coin", "flag-", "ball-", "club-")) and "tower" not in name else boxes(P, s, .5 if k == "ar" else None)
    if bx == "more":
        for g in (1.5, 2.2, 3.2, 5):
            globals()["COARSE"] = g; lo = P.min(0); Q = P.copy(); D = (P.max(0) - lo); r = D.max() / 22 * g; bx = boxes2(P, r)
            if len(bx) <= 60: break
    finish(k + "_" + name.replace("-", "_"), floor=size.max() > 1.2, ao=10, dist=float(min(2.2, .1 + size.max() * .25)), out=OUT, wide=60)
    return k + "_" + name.replace("-", "_"), [round(float(v), 2) for v in size], hexs(paint[0]) if paint is not None else None, bx, tris
def boxes2(P, r):
    lo = P.min(0); n = np.maximum(1, np.ceil((P.max(0) - lo) / r).astype(int)); c = np.minimum(((P - lo) / r).astype(int), n - 1); left = {}
    for q in np.unique(c, axis=0): m = (c == q).all(1); left[tuple(int(v) for v in q)] = (P[m].min(0), P[m].max(0))
    out = []
    for k in sorted(left, key=lambda q: (q[1], q[0], q[2])):
        if k not in left: continue
        x, y, z = k; x1 = x
        while (x1 + 1, y, z) in left: x1 += 1
        z1 = z
        while all((i, y, z1 + 1) in left for i in range(x, x1 + 1)): z1 += 1
        y1 = y
        while all((i, y1 + 1, j) in left for i in range(x, x1 + 1) for j in range(z, z1 + 1)): y1 += 1
        cs = [(i, h, j) for i in range(x, x1 + 1) for j in range(z, z1 + 1) for h in range(y, y1 + 1)]; a, b = np.min([left[q][0] for q in cs], 0), np.max([left[q][1] for q in cs], 0)
        for q in cs: del left[q]
        out.append([round(float(v), 2) for v in (*a, *b)])
    return out
def plain(info):
    """the platformer set is all blocks and slopes, so what you stand on can be exact"""
    for n, i in info.items():
        if not i["b"]: continue
        lo = [min(b[q] for b in i["b"]) for q in range(3)]; hi = [max(b[q + 3] for b in i["b"]) for q in range(3)]; w, h, d = i["s"]
        if "hole" in n: i["b"] = [[-3, lo[1], -3, -.95, hi[1], 3], [.95, lo[1], -3, 3, hi[1], 3], [-.95, lo[1], -3, .95, hi[1], -.95], [-.95, lo[1], .95, .95, hi[1], 3]]
        elif "slope" in n:
            back = [b for b in i["b"] if b[4] > hi[1] - .4]; up = 1 if sum(b[2] + b[5] for b in back) > 0 else -1; t = 2. if d > 3 and d < 5 else 1.; i["r"] = [[-w / 2, -d / 2 * up, w / 2, d / 2 * up, lo[1] + t, hi[1], 1]]
            st = 6; i["b"] = [[-w / 2, lo[1], min(a, b), w / 2, round(lo[1] + t + (hi[1] - lo[1] - t) * q / st - .02, 2), max(a, b)] for q in range(st) for a, b in [((-d / 2 + d * q / st) * up, (-d / 2 + d * (q + 1) / st) * up)]]
        elif n.startswith(("pf_platform", "pf_floor", "pf_barrier")) or n.startswith("pf_pillar"): i["b"] = [[*lo, *hi]]
        i["b"] = [[round(v, 2) for v in b] for b in i["b"]]
OUT = {}
if __name__ == "__main__":
    src, dst = sys.argv[1:3]
    for k in sys.argv[3:] or KITS:
        OUT.clear(); info = {}; bad = []
        fs = sorted(glob.glob(f"{src}/{KITS[k][0]}/**/*.glb", recursive=True))
        for f in fs:
            try: n, sz, paint, bx, tr = model(k, f); info[n] = dict(s=sz, b=bx, t=tr, **(dict(c=paint) if paint else {}))
            except Exception as e: import traceback; bad.append(f); print("BAD", f, repr(e)[:200], traceback.format_exc()[-300:], flush=True)
        if k == "gf": n, sz, paint, bx, tr = model(k, next(f for f in fs if f.endswith("/windmill.glb")), "blades"); info[n] = dict(s=sz, b=[], t=tr)
        if k == "pf": plain(info)
        pack(OUT, f"{dst}/kit_{k}.bin"); json.dump(info, open(f"{dst}/kit_{k}.json", "w"), separators=(",", ":")); print("KIT", k, len(info), "size", os.path.getsize(f"{dst}/kit_{k}.bin"), "boxes", sum(len(i["b"]) for i in info.values()), "bad", len(bad), flush=True)
