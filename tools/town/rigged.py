# Packs a big moving model for the game: a lighter body, and every pose of every move as one turn, one spot and one size per bone.
# Things that move without bones (the rings of the Ophanim) get a bone of their own.
# CLIPS="Old name=new,Other=other" keeps only those moves. STAY="walk,run" takes the travelling out of those, so the game can do it.
# Usage: python3 rigged.py <model.glb> <out.bin> <how much to keep, 0 to 1> <texture size> [part of a name=how much ...]
import bpy, io, json, struct, sys, tempfile, os, numpy as np
from PIL import Image
SRC, OUT, KEEP, SIZE = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]); SOME = dict(q.split("=") for q in sys.argv[5:]); FPS = 20; CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
def glb(f):
    r = open(f, "rb").read(); n = struct.unpack("<I", r[12:16])[0]; j = json.loads(r[20:20 + n]); b = r[28 + n:]
    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); c = NC[a["type"]]; t = np.dtype(CT[a["componentType"]]); st = v.get("byteStride", 0)
        if st and st != t.itemsize * c: return np.stack([np.frombuffer(b, t, c, o + k * st) for k in range(a["count"])])
        return np.frombuffer(b, t, a["count"] * c, o).reshape(-1, c)
    return j, b, acc
J, B, A = glb(SRC)
# older files keep their color under another name
for m_ in J.get("materials", []):
    q_ = m_.get("extensions", {}).get("KHR_materials_pbrSpecularGlossiness")
    if q_: m_["pbrMetallicRoughness"] = {"baseColorFactor": q_.get("diffuseFactor", [1, 1, 1, 1]), "metallicFactor": 0, "roughnessFactor": max(.35, 1 - q_.get("glossinessFactor", 1) * .5), **({"baseColorTexture": q_["diffuseTexture"]} if "diffuseTexture" in q_ else {})}
# ---- the moves, straight from the file ----
nodes = J["nodes"]
for n_ in nodes:  # some files keep a whole matrix where others have a spot, a turn and a size
    if "matrix" in n_: M_ = np.array(n_.pop("matrix"), float).reshape(4, 4).T; s_ = np.linalg.norm(M_[:3, :3], axis=0); s_[0] *= np.sign(np.linalg.det(M_[:3, :3])) or 1; from_ = __import__("scipy.spatial.transform", fromlist=["Rotation"]).Rotation; n_.update(translation=M_[:3, 3].tolist(), scale=s_.tolist(), rotation=from_.from_matrix(M_[:3, :3] / s_).as_quat().tolist())
up = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}; ONE = int(os.environ.get("SKIN", -1)); [n.pop("mesh") for n in nodes if ONE >= 0 and "mesh" in n and n.get("skin") != ONE]; skin = J.get("skins", [{"joints": []}])[max(ONE, 0)]; own = [i for i, n in enumerate(nodes) if "mesh" in n and "skin" not in n]; joints = skin["joints"] + own; inv = np.concatenate([A(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1) if skin["joints"] else np.zeros((0, 4, 4)), np.tile(np.eye(4), (len(own), 1, 1))]); names = [nodes[i].get("name", str(i)) for i in joints]
order = []; [order.append(i) for i in range(len(nodes)) if False]
def walk(i): order.append(i); [walk(c) for c in nodes[i].get("children", [])]
for i in range(len(nodes)):
    if i not in up: walk(i)
def mats(t, q, s):
    x, y, z, w = q.T; M = np.zeros((len(q), 4, 4)); M[:, 0, 0] = 1 - 2 * (y * y + z * z); M[:, 0, 1] = 2 * (x * y - z * w); M[:, 0, 2] = 2 * (x * z + y * w); M[:, 1, 0] = 2 * (x * y + z * w); M[:, 1, 1] = 1 - 2 * (x * x + z * z); M[:, 1, 2] = 2 * (y * z - x * w); M[:, 2, 0] = 2 * (x * z - y * w); M[:, 2, 1] = 2 * (y * z + x * w); M[:, 2, 2] = 1 - 2 * (x * x + y * y); M[:, :3, :3] *= s[:, None, :]; M[:, :3, 3] = t; M[:, 3, 3] = 1; return M
def quat(R):
    q = np.empty((len(R), 4)); t = np.trace(R, axis1=1, axis2=2)
    for i, (m, tr) in enumerate(zip(R, t)):
        if not np.isfinite(m).all(): m, tr = np.eye(3), 3.0  # shrunk to nothing, so it isn't facing anywhere
        K = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], tr]]); w, v = np.linalg.eigh(K / 3); q[i] = v[:, 3]
    return q
clips, rows, at, worst = {}, [], 0, 0; WANT = dict(q.split("=") for q in os.environ.get("CLIPS", "").split(",") if q); STAY = [q for q in os.environ.get("STAY", "").split(",") if q]
if WANT: J["animations"] = [{**a, "name": WANT[a["name"].split("|")[-1]]} for a in J["animations"] if a["name"].split("|")[-1] in WANT]; assert len(J["animations"]) == len(WANT), [a["name"] for a in J["animations"]]
# CUT="Old name:idle=0-4,bite=49-53" takes moves out of one long one, by the second. SKIN=2 picks which of several bodies in the file to pack.
def part(an, a, b):
    S2 = []
    for s in an["samplers"]: S2.append({**s, "cut": (a, b)})
    return {**an, "samplers": S2}
if os.environ.get("CUT"): src_, L_ = os.environ["CUT"].split(":"); was_ = next(a for a in J["animations"] if a["name"].split("|")[-1] == src_); J["animations"] = [{**part(was_, *map(float, q.split("=")[1].split("-"))), "name": q.split("=")[0]} for q in L_.split(",")]
BASE = {}
for an in J.get("animations") or [{"name": "rest", "samplers": [], "channels": []}]:
    S = an["samplers"]; t0_ = S[0]["cut"][0] if S and "cut" in S[0] else 0; T_ = S[0]["cut"][1] - t0_ if S and "cut" in S[0] else max([A(s["input"])[-1, 0] for s in S] or [0.05]); F = max(2, int(round(T_ * FPS)) + 1); ts = np.linspace(0, T_, F); L = {}
    tr = {i: (np.tile(n.get("translation", [0, 0, 0]), (F, 1)).astype(float), np.tile(n.get("rotation", [0, 0, 0, 1]), (F, 1)).astype(float), np.tile(n.get("scale", [1, 1, 1]), (F, 1)).astype(float)) for i, n in enumerate(nodes)}
    for c in an["channels"]:
        s = S[c["sampler"]]; x = A(s["input"])[:, 0]; y = A(s["output"]).astype(float); k = {"translation": 0, "rotation": 1, "scale": 2}.get(c["target"]["path"]);
        if k is None: continue
        if k == 1:
            for i in range(1, len(y)):
                if (y[i] * y[i - 1]).sum() < 0: y[i] = -y[i]
        v = np.stack([np.interp(ts + t0_, x, y[:, d]) for d in range(y.shape[1])], 1); v = v / np.linalg.norm(v, axis=1, keepdims=True) if k == 1 else v; tr[c["target"]["node"]][k][:] = v
    for i in order: M = mats(tr[i][0], tr[i][1], tr[i][2]); L[i] = L[up[i]] @ M if i in up else M
    if an["name"] in STAY:
        C = np.stack([L[i][:, :3, 3] for i in skin["joints"]]).mean(0); D_ = C[-1] - C[0]; D_[1] = 0; print("  took out", D_.round(2))
        for i in L: L[i] = L[i].copy(); L[i][:, :3, 3] -= np.outer(np.arange(F) / (F - 1), D_)
    if an["name"] in os.environ.get("PIN", "").split(","):  # PIN="swim" holds it on the spot and facing one way, however far it wandered
        C = np.stack([L[i][:, :3, 3] for i in skin["joints"]], 1); m_ = C.mean(1); V_ = C - m_[:, None]; ax_ = []
        for f in range(F): u_, sg_, vt_ = np.linalg.svd(V_[f][:, [0, 2]], full_matrices=False); a_ = vt_[0]; ax_.append(a_ if not ax_ or a_ @ ax_[-1] > 0 else -a_)
        yaw_ = np.unwrap([np.arctan2(a[0], a[1]) for a in ax_]); yaw_ = np.interp(np.arange(F), *zip(*[(k, yaw_[max(0, k - 6):k + 7].mean()) for k in range(0, F, 4)])); print("  pinned", an["name"], (m_[-1] - m_[0]).round(1), "turned", np.degrees(yaw_[-1] - yaw_[0]).round())
        turn_ = abs(yaw_[-1] - yaw_[0]) > 1
        for f in range(F):
            a = -(yaw_[f] - yaw_[0]) if turn_ else 0; R_ = np.eye(4); R_[0, 0] = R_[2, 2] = np.cos(a); R_[0, 2] = np.sin(a); R_[2, 0] = -np.sin(a); k0 = np.eye(4); k0[:3, 3] = -m_[f]; k1 = np.eye(4); k1[:3, 3] = m_[0]; X_ = k1 @ R_ @ k0
            for i in L: L[i] = L[i].copy() if f == 0 else L[i]; L[i][f] = X_ @ L[i][f]
    BASE[an["name"].split("|")[-1]] = (L, F)
    for f in range(F):
        G = np.stack([L[i][f] for i in joints]) @ inv; sc = np.cbrt(np.abs(np.linalg.det(G[:, :3, :3]))); q = quat(G[:, :3, :3] / sc[:, None, None]); worst = max(worst, np.abs(G[:, :3, 3]).max()); rows.append(np.hstack([q, G[:, :3, 3], sc[:, None]]))
    clips[an["name"].split("|")[-1]] = [at, F, round(float(T_), 3)]; at += F; print(an["name"], F, "scale", sc.min().round(3), sc.max().round(3), flush=True)
# ---- Pigman came with four ways of walking about and nothing else, so his swings, his roar and his fall are worked out here ----
EXTRA = SOME.pop("extra", "")
if EXTRA == "pigman":
    who = {n.get("name", ""): i for i, n in enumerate(nodes)}; kids = lambda i: [i] + [k for c in nodes[i].get("children", []) for k in kids(c)]; nm = lambda s: next(i for k, i in who.items() if k.startswith(s))
    ez = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (v - a) / (b - a)))); axe = kids(nm("Axe_0")); armR, armL, spine, head, foreR = [kids(nm(k)) for k in ("arm.R", "arm.L", "spine", "head", "forearm.R")]; armR += axe; foreR = foreR + axe; spine += axe; everything = list(range(len(nodes)))
    def turn(G, part, at, ax, deg):
        a = np.radians(deg); c, s_ = np.cos(a), np.sin(a); R = np.eye(4); R[:3, :3] = {"x": [[1, 0, 0], [0, c, -s_], [0, s_, c]], "y": [[c, 0, s_], [0, 1, 0], [-s_, 0, c]], "z": [[c, -s_, 0], [s_, c, 0], [0, 0, 1]]}[ax]; p = np.eye(4); p[:3, 3] = at; q = np.eye(4); q[:3, 3] = -np.asarray(at); M = p @ R @ q
        for i in part: G[i] = M @ G[i]
    def make(name, secs, fn):
        global at
        L, n0 = BASE["pig_idle_still"]; F = int(secs * FPS) + 1
        for f in range(F):
            G = {i: L[i][min(f, n0 - 1) if f < n0 else n0 - 1].copy() for i in everything}; P = lambda s: G[nm(s)][:3, 3].copy(); fn(G, f / (F - 1), P); Q_ = np.stack([G[i] for i in joints]) @ inv; sc = np.cbrt(np.abs(np.linalg.det(Q_[:, :3, :3]))); rows.append(np.hstack([quat(Q_[:, :3, :3] / sc[:, None, None]), Q_[:, :3, 3], sc[:, None]]))
        clips[name] = [at, F, secs]; at += F
    def chop(G, u, P): up = ez(0, .45, u); dn = ez(.5, .62, u); bk = ez(.75, 1, u); turn(G, foreR, P("forearm.R"), "x", -35 * up * (1 - dn)); turn(G, armR, P("arm.R"), "x", (-150 * up + 115 * dn) * (1 - bk)); turn(G, spine, P("spine"), "x", (-22 * up + 62 * dn) * (1 - bk))
    def spin(G, u, P): up = ez(0, .2, u) * (1 - ez(.85, 1, u)); turn(G, armR, P("arm.R"), "x", -78 * up); turn(G, armL, P("arm.L"), "z", 55 * up); turn(G, spine, P("spine"), "x", 14 * up); turn(G, everything, [P("hip")[0], 0, P("hip")[2]], "y", -1080 * ez(.12, .92, u))
    def roar(G, u, P): up = ez(0, .25, u) * (1 - ez(.8, 1, u)); sh = np.sin(u * 60) * 3 * up; turn(G, head, P("head"), "x", -30 * up + sh); turn(G, armR, P("arm.R"), "z", -48 * up); turn(G, armL, P("arm.L"), "z", 48 * up); turn(G, spine, P("spine"), "x", -20 * up + sh * .4)
    def die(G, u, P): a = ez(.1, .62, u); turn(G, head, P("head"), "x", -35 * ez(0, .3, u)); turn(G, armR, P("arm.R"), "z", -60 * a); turn(G, armL, P("arm.L"), "z", 60 * a); h = P("hip"); turn(G, everything, [h[0], h[1] * .14, h[2] - .2], "x", -88 * a)
    make("attack", 1.3, chop); make("spin", 1.6, spin); make("roar", 1.7, roar); make("death", 1.6, die)
# ---- The big dragon came with ways of getting about and nothing to fight with. Bites, fire, a roar, a stomp, a spin, and somewhere to sleep ----
if EXTRA == "dragon":
    who = {n.get("name", ""): i for i, n in enumerate(nodes)}; kids = lambda i: [i] + [k for c in nodes[i].get("children", []) for k in kids(c)]; nm = lambda s: next(i for k, i in who.items() if k.startswith(s)); ez = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (v - a) / (b - a)))); everything = list(range(len(nodes)))
    NECK = ["DEF-Spine.004", "DEF-Spine.005", "DEF-neck_", "DEF-neck.001", "DEF-neck.002", "DEF-neck.003"]
    def turn(G, part, at, ax, deg):
        a = np.radians(deg); c, s_ = np.cos(a), np.sin(a); R = np.eye(4); R[:3, :3] = {"x": [[1, 0, 0], [0, c, -s_], [0, s_, c]], "y": [[c, 0, s_], [0, 1, 0], [-s_, 0, c]], "z": [[c, -s_, 0], [s_, c, 0], [0, 0, 1]]}[ax]; p = np.eye(4); p[:3, 3] = at; q = np.eye(4); q[:3, 3] = -np.asarray(at); M = p @ R @ q
        for i in part: G[i] = M @ G[i]
    def neck(G, P, ax, deg, L=NECK[1:]): [turn(G, kids(nm(k)), P(k), ax, deg / len(L)) for k in L]
    def head(G, P, deg, ax="x"): turn(G, kids(nm("DEF-neck.004")), P("DEF-neck.004"), ax, deg)
    def jaw(G, P, deg): turn(G, kids(nm("DEF-Bone_")), P("DEF-Bone_"), "x", deg)
    def wings(G, P, deg): turn(G, kids(nm("DEF-Wing_Base.L")), P("DEF-Wing_Base.L"), "z", deg); turn(G, kids(nm("DEF-Wing_Base.R")), P("DEF-Wing_Base.R"), "z", -deg)
    def make(name, secs, fn, base="idle"):
        global at
        L, n0 = BASE[base]; F = int(secs * FPS) + 1
        for f in range(F): G = {i: L[i][f % (n0 - 1)].copy() for i in everything}; fn(G, f / (F - 1), lambda s: G[nm(s)][:3, 3].copy()); Q_ = np.stack([G[i] for i in joints]) @ inv; sc = np.cbrt(np.abs(np.linalg.det(Q_[:, :3, :3]))); rows.append(np.hstack([quat(Q_[:, :3, :3] / sc[:, None, None]), Q_[:, :3, 3], sc[:, None]])); 
        clips[name] = [at, F, secs]; at += F
    def bite(G, u, P): up = ez(0, .38, u) * (1 - ez(.42, .54, u)); dn = ez(.42, .56, u) * (1 - ez(.68, 1, u)); neck(G, P, "x", -46 * up + 42 * dn); head(G, P, 14 * up - 12 * dn); jaw(G, P, 34 * ez(.1, .4, u) * (1 - ez(.52, .6, u)))
    def breath(G, u, P): up = ez(0, .34, u) * (1 - ez(.38, .48, u)); on = ez(.38, .48, u) * (1 - ez(.92, 1, u)); neck(G, P, "x", -44 * up + 20 * on); neck(G, P, "y", 34 * np.sin((u - .42) * 9) * on); head(G, P, 20 * up - 10 * on); jaw(G, P, 10 * up + 34 * on + np.sin(u * 90) * 2 * on); wings(G, P, 16 * up + 8 * on)
    def roar(G, u, P): up = ez(0, .24, u) * (1 - ez(.82, 1, u)); sh = np.sin(u * 70) * 2.4 * up; neck(G, P, "x", -40 * up + sh); head(G, P, -8 * up); jaw(G, P, 40 * up + sh); wings(G, P, 30 * up + sh)
    def stomp(G, u, P):
        up = ez(0, .42, u) * (1 - ez(.48, .6, u)); dn = ez(.5, .62, u) * (1 - ez(.75, 1, u)); turn(G, kids(nm("DEF-Spine_")), P("DEF-Spine_"), "x", -26 * up + 7 * dn); wings(G, P, 34 * up - 12 * dn); neck(G, P, "x", -10 * up + 18 * dn); jaw(G, P, 24 * up)
        for s_ in "LR": turn(G, kids(nm("DEF-upper_arm." + s_)), P("DEF-upper_arm." + s_), "x", -52 * up)
    def spin(G, u, P): k = ez(.05, .2, u) * (1 - ez(.85, 1, u)); h = P("DEF-Spine_"); neck(G, P, "x", 14 * k); wings(G, P, 14 * k); turn(G, everything, [h[0], 0, h[2]], "y", 360 * ez(.1, .92, u))
    def hurt(G, u, P): k = ez(0, .16, u) * (1 - ez(.5, 1, u)); neck(G, P, "x", -30 * k); neck(G, P, "y", 26 * np.sin(u * 20) * k); jaw(G, P, 26 * k); wings(G, P, 16 * k)
    def die(G, u, P): a = ez(.1, .6, u); jaw(G, P, 34 * ez(0, .2, u) * (1 - .6 * a)); neck(G, P, "x", -34 * ez(0, .25, u) * (1 - a) + 34 * a); wings(G, P, -24 * a); h = P("DEF-Spine_"); turn(G, everything, [h[0], h[1] * .3, h[2]], "z", 78 * a)
    def sleep(G, u, P): b = np.sin(u * 2 * np.pi); neck(G, P, "x", 66 + 2.4 * b, NECK); neck(G, P, "y", 40); head(G, P, -30); wings(G, P, -6 + 1.6 * b)
    make("bite", 1.1, bite); make("breath", 2.6, breath); make("roar", 2.2, roar); make("stomp", 1.6, stomp); make("spin", 1.5, spin); make("hurt", .9, hurt); make("death", 2.6, die); make("sleep", 4, sleep, "sit"); clips["hover"] = clips["fly"]
W = np.stack(rows)  # frames, bones, 8
for a, n, _ in clips.values():
    for f in range(a + 1, a + n): d = (W[f, :, :4] * W[f - 1, :, :4]).sum(1) < 0; W[f, d, :4] *= -1
K = max(worst * 1.01, 1); KS = float(W[:, :, 7].max()); Q = np.concatenate([W[:, :, :4] * 32000, W[:, :, 4:7] / K * 32000, W[:, :, 7:] / KS * 32000], 2).round().clip(-32767, 32767).astype(np.int16)
# ---- the body, made lighter ----
bpy.ops.wm.read_factory_settings(use_empty=True)
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import cv2
from scipy.ndimage import distance_transform_edt
UVS = {}  # which parts of each picture are used, so the empty space round them can be painted over and never shows at a seam
MATS = [m["name"] for m in J["materials"]]; blobs, off, parts = [], 0, []
def put(x):
    global off
    x = bytes(x); x += b"\0" * (-len(x) % 4); blobs.append(x); off += len(x); return [off - len(x), len(x)]
# Blender only thins the body out. Every corner is put back where the file has it first, since the importer moves a body whose bones carry a size of their own.
for ni, no in enumerate(nodes):
    if "mesh" not in no: continue
    nm_ = no.get("name", str(ni)); ratio = next((float(v) for k, v in SOME.items() if k in nm_), KEEP)
    if EXTRA == "pigman" and nm_ == "Object_32" : continue  # a patch of leg fur saved forty times too big
    for p in J["meshes"][no["mesh"]]["primitives"]:
        if any(q and MATS[p["material"]].startswith(q) for q in os.environ.get("DROP", "").split(",")): continue
        at_ = p["attributes"]; IX = A(p["indices"]).reshape(-1).astype(int); use, IX = np.unique(IX, return_inverse=True); P1 = A(at_["POSITION"])[use].astype(float); N1 = A(at_["NORMAL"])[use].astype(float); mi = p["material"]; P1 = P1 * (0.026 if EXTRA == "pigman" and MATS[mi] == "PigMan_Axe" else 1); tc = J["materials"][mi].get("pbrMetallicRoughness", {}).get("baseColorTexture", {}).get("texCoord", 0); U1 = A(at_.get(f"TEXCOORD_{tc}", at_.get("TEXCOORD_0", at_["POSITION"])))[use][:, :2].astype(float); UVS.setdefault(mi, []).append((U1, IX)); size = np.ptp(P1, axis=0).max() or 1; X1 = P1 / size
        if "skin" in no: J1 = A(at_["JOINTS_0"])[use].astype(int); W1 = A(at_["WEIGHTS_0"])[use].astype(float)
        else: J1 = np.zeros((len(P1), 4), int); J1[:, 0] = len(skin["joints"]) + own.index(ni); W1 = np.zeros((len(P1), 4)); W1[:, 0] = 1
        W1 = W1 / np.maximum(W1.sum(1, keepdims=True), 1e-9); me = bpy.data.meshes.new("m"); 
        # corners that sit in the same spot are one corner while it's being thinned, or the seams come apart
        _, one, back = np.unique((X1 * 1e5).round().astype(int), axis=0, return_index=True, return_inverse=True); back = back.reshape(-1); tri = back[IX].reshape(-1, 3); good = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); src = IX.reshape(-1, 3)[good]; tri = tri[good]
        me.from_pydata(X1[one].tolist(), [], tri.tolist()); uv = me.uv_layers.new(name="u"); flat = np.empty(len(me.loops) * 2); 
        assert len(me.polygons) == len(tri); flat[:] = U1[src.reshape(-1)].reshape(-1); uv.data.foreach_set("uv", flat); o = bpy.data.objects.new("o", me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o
        if ratio < 0.999: m = o.modifiers.new("d", "DECIMATE"); m.ratio = ratio; bpy.ops.object.modifier_apply(modifier="d")
        me = o.data; me.calc_loop_triangles(); T3 = np.array([t.loops for t in me.loop_triangles]).reshape(-1); vi = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); q = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", q); q = q.reshape(-1, 2)
        cn = np.array([me.loop_triangles[k // 3].normal for k in range(len(T3))]); lp = np.hstack([co[vi[T3]], q[T3]]); key = np.unique(np.hstack([(lp * [1e5, 1e5, 1e5, 2e4, 2e4]).round(), (cn > 0) * 0]).astype(np.int64), axis=0, return_index=True, return_inverse=True); first, IX2 = key[1], key[2].reshape(-1); P2 = lp[first, :3]; U2 = lp[first, 3:]; F2 = cn[first]
        # every new corner takes its bone, its light and, near a seam, its bit of picture from the same piece of the body it was cut from
        n0 = len(X1); I3 = IX.reshape(-1, 3); isle = connected_components(coo_matrix((np.ones(len(I3) * 2), (np.r_[I3[:, 0], I3[:, 1]], np.r_[I3[:, 1], I3[:, 2]])), shape=(n0, n0)), directed=False)[1]; t3 = IX2.reshape(-1, 3); fn3 = cn[::3]; of = isle[I3[cKDTree(np.hstack([X1[I3].mean(1), U1[I3].mean(1) * 0.15])).query(np.hstack([P2[t3].mean(1), U2[t3].mean(1) * 0.15]))[1], 0]]
        ci = np.repeat(of, 3); pos = P2[t3.reshape(-1)]; uv2 = U2[t3.reshape(-1)].copy(); fnn = np.repeat(fn3, 3, 0); nr = np.empty(len(pos), int)
        for q_ in np.unique(ci): w_ = np.where(ci == q_)[0]; own_ = np.where(isle == q_)[0]; nr[w_] = own_[cKDTree(np.hstack([X1[own_], N1[own_] * 0.02])).query(np.hstack([pos[w_], fnn[w_] * 0.02]))[1]]
        off_ = np.abs(uv2 - U1[nr]).max(1) > 0.012; uv2[off_] = U1[nr][off_]; _, first, IX2 = np.unique(np.hstack([(pos * 1e5).round(), (uv2 * 2e4).round(), (N1[nr] * 9).round()]).astype(np.int64), axis=0, return_index=True, return_inverse=True); IX2 = IX2.reshape(-1); P2 = pos[first]; U2 = uv2[first]; near = nr[first]
        parts.append([mi, len(P2), len(IX2), put((P2 * size).astype("<f4").tobytes()), put(np.hstack([(N1[near] * 127).round(), np.zeros((len(P2), 1))]).astype(np.int8).tobytes()), put(U2.astype("<f4").tobytes()), put(J1[near].astype("<u2").tobytes()), put((W1[near] * 255).round().astype(np.uint8).tobytes()), put(IX2.astype("<u2" if len(P2) < 65536 else "<u4").tobytes())]); print(nm_, len(P2), len(IX2) // 3, "of", len(IX) // 3, flush=True); bpy.data.objects.remove(o)
def bleed(pic, mi, skip):
    if skip or mi not in UVS or max(np.abs(u).max() for u, _ in UVS[mi]) > 1.01 or min(u.min() for u, _ in UVS[mi]) < -0.01: return pic
    w, h = pic.size; mask = np.zeros((h, w), np.uint8)
    for u, ix in UVS[mi]: [cv2.fillConvexPoly(mask, t, 255) for t in (u[ix.reshape(-1, 3)] * [w, h] - 0.5).round().astype(np.int32)]
    mask = cv2.erode(mask, np.ones((3, 3), np.uint8)); y, x = distance_transform_edt(mask == 0, return_distances=False, return_indices=True); return Image.fromarray(np.asarray(pic)[y, x])
mats_ = []; done = {}
for m in J["materials"]:
    pb = m.get("pbrMetallicRoughness", {}); e = {"c": pb.get("baseColorFactor", [1, 1, 1, 1]), "m": pb.get("metallicFactor", 1), "r": pb.get("roughnessFactor", 1), "e": m.get("emissiveFactor", [0, 0, 0]), **({"cut": 1} if m.get("alphaMode", "OPAQUE") != "OPAQUE" else {}), **({"blend": 1} if m.get("alphaMode") == "BLEND" else {}), **({"at": m.get("alphaCutoff", 0.5)} if m.get("alphaMode") == "MASK" else {}), **({"ao": m["occlusionTexture"].get("strength", 1)} if "occlusionTexture" in m else {}), **({"near": 1} if any(q.get("magFilter") == 9728 for q in J.get("samplers", [])) else {}), **({"ns": m["normalTexture"]["scale"]} if "scale" in m.get("normalTexture", {}) else {}), **({"cc": m["extensions"]["KHR_materials_clearcoat"].get("clearcoatFactor", 0)} if "KHR_materials_clearcoat" in m.get("extensions", {}) else {})}
    for n, t, size in (("tc", pb.get("baseColorTexture"), SIZE), ("tn", m.get("normalTexture"), SIZE), ("tr", pb.get("metallicRoughnessTexture"), SIZE // 2), ("te", m.get("emissiveTexture"), SIZE // 2)):
        if not t: continue
        im = J["textures"][t["index"]]["source"]
        if (im, size) not in done: v = J["bufferViews"][J["images"][im]["bufferView"]]; pic = Image.open(io.BytesIO(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGBA" if n == "tc" and "cut" in e else "RGB"); pic.thumbnail((size, size), Image.LANCZOS); pic = pic.convert("RGB").resize((256, 256), Image.NEAREST) if os.environ.get("FLAT") else bleed(pic, len(mats_), "cut" in e); o = io.BytesIO(); pic.save(o, "WEBP", quality=90, lossless=max(pic.size) <= 128); done[(im, size)] = put(o.getvalue())
        e[n] = done[(im, size)]
    mats_.append(e)
f = Q.reshape(len(Q), -1).astype(np.int32); f = np.diff(np.vstack([np.zeros((1, f.shape[1]), np.int32), f]), axis=0).astype(np.int16)
head = {"bones": len(joints), "frames": len(Q), "k": K, "ks": KS, "clips": clips, "parts": parts, "mats": mats_, "poses": put(f.T.tobytes())}; h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(OUT, "wb").write(struct.pack("<I", len(h)) + h + b"".join(blobs)); print("done", off, "reach", worst)
