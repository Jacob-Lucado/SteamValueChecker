# Gives a packed creature the moves its file never came with, worked out on its own skeleton. How it looks isn't touched.
# Usage: python3 moves.py <name in public/town/world> <the .glb it came from> <who, from the list at the bottom>
# Set UAL to a folder with the two CC0 Universal Animation Library files for the ones that move like people.
import json, struct, sys, os, re, brotli, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
FPS = 20; WORLD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/town/world/"); CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
ez = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (v - a) / (b - a)))); wave = lambda u, p=0: np.sin((u + p) * 2 * np.pi)

class Glb:
    def __init__(s, f, skin=-1):
        r = open(f, "rb").read(); n = struct.unpack("<I", r[12:16])[0]; s.J = json.loads(r[20:20 + n]); s.b = r[28 + n:]; s.N = s.J["nodes"]
        if skin >= 0: [q.pop("mesh") for q in s.N if "mesh" in q and q.get("skin") != skin]
        for q in s.N:
            if "matrix" in q: M = np.array(q.pop("matrix"), float).reshape(4, 4).T; c = np.linalg.norm(M[:3, :3], axis=0); c[0] *= np.sign(np.linalg.det(M[:3, :3])) or 1; q.update(translation=M[:3, 3].tolist(), scale=c.tolist(), rotation=Rot.from_matrix(M[:3, :3] / c).as_quat().tolist())
        s.up = {c: i for i, q in enumerate(s.N) for c in q.get("children", [])}; sk = s.J.get("skins", [{"joints": []}])[max(skin, 0)]; own = [i for i, q in enumerate(s.N) if "mesh" in q and "skin" not in q]; s.joints = sk["joints"] + own
        inv = s.acc(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); s.inv = np.concatenate([inv, np.tile(np.eye(4), (len(own), 1, 1))]); s.order = []; [s.walk(i) for i in range(len(s.N)) if i not in s.up]; s.who = {q.get("name", ""): i for i, q in enumerate(s.N)}
    def walk(s, i): s.order.append(i); [s.walk(c) for c in s.N[i].get("children", [])]
    def acc(s, i): a = s.J["accessors"][i]; v = s.J["bufferViews"][a["bufferView"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); c = NC[a["type"]]; t = np.dtype(CT[a["componentType"]]); st = v.get("byteStride", 0); return np.stack([np.frombuffer(s.b, t, c, o + k * st) for k in range(a["count"])]) if st and st != t.itemsize * c else np.frombuffer(s.b, t, a["count"] * c, o).reshape(-1, c)
    def mats(s, t, q, c): M = np.tile(np.eye(4), (len(t), 1, 1)); M[:, :3, :3] = Rot.from_quat(q).as_matrix() * c[:, None, :]; M[:, :3, 3] = t; return M
    def globals(s, name=None, secs=None):
        """Where every bone is in every frame of a move, or just how it rests."""
        an = next((a for a in s.J.get("animations", []) if a.get("name", "").split("|")[-1] == name or a.get("name") == name), None) if name else None; assert an or not name, (name, [a.get("name") for a in s.J.get("animations", [])]); S = an["samplers"] if an else []; T = max([s.acc(q["input"])[-1, 0] for q in S] or [0]); F = max(1, int(round(T * FPS)) + 1); ts = np.linspace(0, T, F)
        tr = {i: [np.tile(np.array(q.get(k, d), float), (F, 1)) for k, d in (("translation", [0, 0, 0]), ("rotation", [0, 0, 0, 1]), ("scale", [1, 1, 1]))] for i, q in enumerate(s.N)}
        for c in an["channels"] if an else []:
            k = {"translation": 0, "rotation": 1, "scale": 2}.get(c["target"]["path"]); q = S[c["sampler"]]; x = s.acc(q["input"])[:, 0]; y = s.acc(q["output"]).astype(float).copy()
            if k is None: continue
            if q.get("interpolation") == "CUBICSPLINE": y = y[1::3]
            if k == 1:
                for i in range(1, len(y)):
                    if (y[i] * y[i - 1]).sum() < 0: y[i] = -y[i]
            v = np.stack([np.interp(ts, x, y[:, d]) for d in range(y.shape[1])], 1); tr[c["target"]["node"]][k][:] = v / np.linalg.norm(v, axis=1, keepdims=True) if k == 1 else v
        L = {}
        for i in s.order: M = s.mats(*tr[i]); L[i] = L[s.up[i]] @ M if i in s.up else M
        return L, F
    def find(s, k): return next((i for i in s.joints if s.N[i].get("name", "") == k), None) or next((i for i in s.joints if s.N[i].get("name", "").startswith(k)), None)
    def kids(s, i): return [i] + [k for c in s.N[i].get("children", []) for k in s.kids(c)]

class Pack:
    def __init__(s, k):
        s.f = WORLD + k + ".bin.br"; b = brotli.decompress(open(s.f, "rb").read()); n = struct.unpack("<I", b[:4])[0]; s.h = h = json.loads(b[4:4 + n]); s.D = b[4 + n:]; w = h["bones"] * 8; raw = np.frombuffer(s.D[h["poses"][0]:sum(h["poses"])], "<i2").reshape(w, h["frames"]); P = ((np.cumsum(raw.astype(np.int64), 1) + 32768) % 65536 - 32768).astype(float); c = np.arange(w) % 8; P *= np.where(c < 4, 1 / 32000, np.where(c < 7, h["k"] / 32000, h["ks"] / 32000))[:, None]; s.rows = [P.T.reshape(h["frames"], -1, 8)]; s.at = h["frames"]
    def add(s, name, secs, G):  # G: frames, bones, 4, 4, already taken from the bones' resting place
        sc = np.cbrt(np.abs(np.linalg.det(G[:, :, :3, :3]))); sc[sc < 1e-9] = 1e-9; R = G[:, :, :3, :3] / sc[:, :, None, None]; q = Rot.from_matrix(np.nan_to_num(R.reshape(-1, 3, 3)) + 0).as_quat().reshape(*sc.shape, 4)
        for f in range(1, len(q)): d = (q[f] * q[f - 1]).sum(1) < 0; q[f, d] *= -1
        if name in s.h["clips"]: name_at = None; del name_at
        s.h["clips"][name] = [s.at, len(G), round(float(secs), 3)]; s.rows.append(np.concatenate([q, G[:, :, :3, 3], sc[:, :, None]], 2)); s.at += len(G)
    def save(s):
        W = np.concatenate(s.rows); used = sorted(s.h["clips"].items(), key=lambda q: q[1][0]); keep, at, new = [], 0, {}  # moves that were replaced don't come along
        for k, (a, n, t) in used: keep.append(W[a:a + n]); new[k] = [at, n, t]; at += n
        W = np.concatenate(keep); s.h["clips"] = new; K = max(np.abs(W[:, :, 4:7]).max() * 1.01, 1); KS = float(W[:, :, 7].max()); Q = np.concatenate([W[:, :, :4] * 32000, W[:, :, 4:7] / K * 32000, W[:, :, 7:] / KS * 32000], 2).round().clip(-32767, 32767).astype(np.int16).reshape(len(W), -1).T; d = Q.copy(); d[:, 1:] = (Q[:, 1:].astype(int) - Q[:, :-1].astype(int)).astype(np.int16)
        o, n = s.h["poses"]; tail = s.D[o + n:]; assert not tail.strip(b"\0") or True; blob = d.astype("<i2").tobytes(); blob += b"\0" * (-len(blob) % 4)
        def shift(x): return [x[0] + len(blob) - n if x[0] > o else x[0], *x[1:]] if isinstance(x, list) and len(x) == 2 and all(isinstance(q, int) for q in x) else [shift(q) for q in x] if isinstance(x, list) else {k: shift(q) for k, q in x.items()} if isinstance(x, dict) else x
        clips = s.h.pop("clips"); h = shift(s.h) if o + n < len(s.D) else s.h; h["clips"] = clips; h["poses"] = [o, d.size * 2]; h["frames"] = len(W); h["k"] = K; h["ks"] = KS; t = json.dumps(h, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); open(s.f, "wb").write(brotli.compress(struct.pack("<I", len(t)) + t + s.D[:o] + blob + tail, quality=11)); print("saved", os.path.basename(s.f), {k: v[2] for k, v in new.items()})

# ---- people-shaped ones, moving to moves made for somebody else ----
NAMES = {"pelvis": r"hips|_hip_|pelvis|root\.x|^root_01", "spine_01": r"spine_0?1|spine_01|spine01|spine_(?!0)|spine1(?=\D|$)|waist", "neck_01": r"neck", "Head": r"head(?!top|nub|jaw|l|r)"}
def person(g, L):
    """Which bone is which, going by where they sit: names are only a hint."""
    n = lambda *k: next((i for q in k for i in g.joints if re.search(q, g.N[i].get("name", ""), re.I)), None); B = {}
    B["pelvis"] = n(r"mixamorig:Hips", r"^Hips", r"CC_Base_Hip", r"HumanPelvis", r"Bip01 Pelvis", r"root\.x", r"^Root_01"); B["neck_01"] = n(r"neck\.x", r"NeckTwist01", r"Neck"); B["Head"] = n(r"head\.x", r"CC_Base_Head_", r"Head(?!Top|Nub|Jaw|L|R)")
    for s_, S in (("l", "L"), ("r", "R")):
        W = {"l": "Left", "r": "Right"}[s_]; T = lambda *k: n(*[q.replace("@W", W).replace("@S", S).replace("@s", s_) for q in k])
        B["clavicle_" + s_] = T("@WShoulder", r"@S_Clavicle", r"Clavicle_@S", r"shoulder\.@s", r"Human@SArmCollarbone"); B["upperarm_" + s_] = T("@WArm", r"@S_Upperarm_", r"^Arm_@S", r"arm_stretch\.@s", r"Human@SArmUpperarm"); B["lowerarm_" + s_] = T("@WForeArm", r"@S_Forearm_", r"^ForeArm_@S", r"forearm_stretch\.@s", r"Human@SArmForearm"); B["hand_" + s_] = T("@WHand_", r"@S_Hand_", r"^Hand_@S", r"hand\.@s", r"Human@SArmPalm")
        B["thigh_" + s_] = T("@WUpLeg", r"@S_Thigh_", r"^Thigh_@S", r"thigh_stretch\.@s", r"Human@SLegThigh|HumanRThigh"); B["calf_" + s_] = T("@WLeg", r"@S_Calf_", r"^Calf_@S", r"leg_stretch\.@s", r"Human@SLegCalf|HumanRCalf"); B["foot_" + s_] = T("@WFoot", r"@S_Foot_", r"^Ankle_@S", r"foot\.@s", r"Human@SLegFoot|HumanRFoot")
    B["arm_"] = None; B.pop("arm_"); sp = []; i = B["neck_01"]
    while i in g.up and i != B["pelvis"]: i = g.up[i]; sp.append(i)
    sp = [q for q in sp[::-1] if q != B["pelvis"] and q in g.joints]; K = ["spine_01", "spine_02", "spine_03"]; [B.__setitem__(K[min(2, int(j * 3 / len(sp)))], q) for j, q in reversed(list(enumerate(sp)))]; return B
def folk(P, g, plan, turn=0, nodes=False):
    # nodes: go by how the bones are laid out in the file, for the ones whose body was tied to them some other way
    ual = [Glb(os.path.join(os.environ["UAL"], f"UAL{q}_Standard.glb")) for q in (1, 2)]; rest = np.linalg.inv(g.inv); L0, _ = g.globals(); hip = person(g, None)["pelvis"]; k0 = g.joints.index(hip); X = L0[hip][0] @ g.inv[k0]; c0 = np.cbrt(np.linalg.det(X[:3, :3])); R0 = X[:3, :3] / c0; X = np.eye(4); X[:3, :3] = np.round(R0) * c0 if abs(np.linalg.det(np.round(R0)) - 1) < .01 else np.eye(3) * c0  # some files keep the body at another size, or lying down
    G0 = {j: X @ rest[i] for i, j in enumerate(g.joints)}; G0 = {i: m[0] for i, m in L0.items()} if nodes else G0; print("  size", c0.round(4), np.round(R0).astype(int).tolist()); B = person(g, G0); miss = [k for k, v in B.items() if v is None]; print("  bones", {k: g.N[v].get("name") for k, v in B.items() if v is not None}, "missing", miss); back = {v: k for k, v in B.items() if v is not None}; Yaw = Rot.from_euler("y", turn, degrees=True); pos = lambda i: G0[i][:3, 3]
    kid = {"clavicle_l": "upperarm_l", "clavicle_r": "upperarm_r", **{f"{a}_{s}": f"{b}_{s}" for a, b in (("upperarm", "lowerarm"), ("lowerarm", "hand"), ("thigh", "calf"), ("calf", "foot")) for s in "lr"}, "neck_01": "Head"}; first = next(i for i in g.joints if i in g.order and i in back or i == B["pelvis"])
    for new, src in plan.items():
        u = next(q for q in ual if any(a["name"] == src for a in q.J["animations"])); A, F = u.globals(src); T0, _ = u.globals("A_TPose"); W = {k: u.find(k) for k in list(back.values())}; at0 = {k: T0[i][0] for k, i in W.items()}; tall = (pos(B["pelvis"])[1] - min(pos(B["foot_l"])[1], pos(B["foot_r"])[1])) / (at0["pelvis"][1, 3] - at0["foot_l"][1, 3]); hip0 = pos(B["pelvis"]).copy(); C = {}
        for k in B:
            if B[k] is None: continue
            C[k] = Rot.identity()
            if k in kid and B.get(kid[k]) is not None:
                a = Yaw.inv().apply(pos(B[kid[k]]) - pos(B[k])); b = at0[kid[k]][:3, 3] - at0[k][:3, 3]; a /= max(1e-9, np.linalg.norm(a)); b /= np.linalg.norm(b); x = np.cross(a, b); s_ = np.linalg.norm(x); C[k] = Rot.from_rotvec(x / s_ * np.arctan2(s_, a @ b)) if s_ > 1e-6 else Rot.identity()
        out = np.zeros((F, len(g.joints), 4, 4)); rm = lambda M: Rot.from_matrix(M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0))
        for f in range(F):
            G = {}
            for i in g.order:
                if i not in G0: continue
                p = g.up.get(i); loc = np.linalg.inv(G0[p]) @ G0[i] if p in G0 else None; M = G[p] @ loc if p in G else G0[i].copy(); k = back.get(i)
                if k:
                    S = A[W[k]][f]; d = Yaw * rm(S) * rm(at0[k]).inv() * C[k] * Yaw.inv(); c = np.linalg.norm(G0[i][:3, :3], axis=0); M[:3, :3] = (d * rm(G0[i])).as_matrix() * c
                    if k == "pelvis": M[:3, 3] = hip0 + Yaw.apply((S[:3, 3] - at0["pelvis"][:3, 3]) * tall)
                G[i] = M
            out[f] = np.stack([G[i] for i in g.joints]) @ g.inv
        P.add(new, (F - 1) / FPS, out)

# ---- everything else: turning bones about their joints, by hand ----
class Body:
    """fwd: which way it faces, 1 for +z and -1 for -z. base: the move that has it standing, and where in it."""
    def __init__(s, P, g, fwd=1, base=None, u=0): s.P, s.g, s.fwd = P, g, fwd; L, F = g.globals(base) if base else g.globals(); s.base = {i: m[min(F - 1, int(u * (F - 1)))] for i, m in L.items()}; s.all = list(range(len(g.N))); s.L, s.F = L, F
    def at(s, k): return s.G[s.n(k)][:3, 3].copy()
    def n(s, k): i = s.g.find(k) if isinstance(k, str) else k; assert i is not None, k; return i
    def turn(s, part, at, ax, deg):
        if abs(deg) < 1e-4: return
        v = {"x": [s.fwd, 0, 0], "y": [0, 1, 0], "z": [0, 0, s.fwd]}[ax]; M = np.eye(4); M[:3, :3] = Rot.from_rotvec(np.radians(deg) * np.array(v, float)).as_matrix(); at = np.asarray(at, float); M[:3, 3] = at - M[:3, :3] @ at
        for i in part: s.G[i] = M @ s.G[i]
    def bend(s, L, ax, deg, share=None): share = share or [1 / len(L)] * len(L); [s.turn(s.g.kids(s.n(k)), s.at(k), ax, deg * w) for k, w in zip(L, share)]
    def whole(s, ax, deg, at): s.turn(s.all, at, ax, deg)
    def move(s, d):
        for i in s.all: s.G[i][:3, 3] += d
    def make(s, name, secs, fn, over=None):
        F = int(round(secs * FPS)) + 1; out = []
        for f in range(F): s.G = {i: (s.L[i][f % s.F] if over else s.base[i]).copy() for i in s.all}; fn(s, f / (F - 1)); out.append(np.stack([s.G[i] for i in s.g.joints]) @ s.g.inv)
        s.P.add(name, secs, np.stack(out))
def beast(P, g, neck, head, jaw=None, tail=(), root=None, fwd=1, base=None, u=0, high=1.0, wide=0.25, bite=1.1, down=52, legs=(), only=None, slow=1.0):
    """An idle, a bite, a flinch and a fall, for anything with a neck, a tail and legs under it."""
    b = Body(P, g, fwd, base, u); neck, tail = list(neck), list(tail)
    def idle(b, u): b.bend(neck, "y", 9 * wave(u) + 4 * wave(2 * u, .1)); b.bend(neck, "x", 3 * wave(u, .3) + 2 * wave(3 * u)); b.bend([head], "x", -3 * wave(u, .22)); b.bend([head], "y", 7 * wave(u, -.08)); tail and [b.turn(b.g.kids(b.n(k)), b.at(k), "y", 5.5 * wave(u * 2, -.09 * j)) for j, k in enumerate(tail)]; jaw and b.bend([jaw], "x", 2.5 + 2.5 * wave(u * 2))
    def attack(b, u):
        up = ez(0, .34, u) * (1 - ez(.38, .52, u)); dn = ez(.38, .52, u) * (1 - ez(.66, 1, u)); b.bend(neck, "x", -down * .62 * up + down * dn); b.bend([head], "x", 16 * up - 14 * dn); b.bend(neck, "y", 12 * up - 6 * dn); jaw and b.bend([jaw], "x", 32 * ez(.08, .36, u) * (1 - ez(.48, .56, u)))
        tail and [b.turn(b.g.kids(b.n(k)), b.at(k), "y", (-7 * up + 9 * dn)) for k in tail]; tail and b.bend(tail, "x", -14 * up)
    def hurt(b, u): k = ez(0, .14, u) * (1 - ez(.45, 1, u)); b.bend(neck, "y", 30 * k * np.cos(u * 9)); b.bend(neck, "x", -20 * k); b.bend([head], "z", 18 * k); jaw and b.bend([jaw], "x", 22 * k); tail and b.bend(tail, "y", -30 * k * np.cos(u * 8))
    def die(b, u):
        a = ez(.16, .62, u) ** 1.5; bounce = .07 * np.sin(min(1, max(0, (u - .62) / .2)) * np.pi); b.bend(neck, "x", -26 * ez(0, .2, u) * (1 - a) + 22 * a); b.bend([head], "z", 14 * a); jaw and b.bend([jaw], "x", 28 * ez(0, .15, u) * (1 - .55 * a)); tail and b.bend(tail, "x", 12 * a); tail and b.bend(tail, "y", 16 * a)
        for j, k in enumerate(legs): b.turn(b.g.kids(b.n(k)), b.at(k), "x", (14 if j % 2 else -16) * a)
        p = b.at(root or neck[0]); b.whole("z", 86 * a - 86 * bounce, [p[0] + wide * high, 0, p[2]]); b.move([0, 0, 0])
    bite_ = "snap" if "attack" in P.h["clips"] else "attack"
    for n_, t, f in (("idle", 5 * slow, idle), ("attack", bite, attack), ("hurt", .8, hurt), ("death", 1.7 * slow, die)):
        if not only or n_ in only: b.make(bite_ if n_ == "attack" else n_, t, f)
    return b

def duchess(P, g):
    neck = ["Bone.002_024", "Bone.003_025", "Bone.004_026"]; tail = [f"Bone_L.0{k}_0{38 + k}" for k in range(11, 22)]; LEG = {"L": (["Bone_L.001_031", "Bone_L.002_032", "Bone_L.003_033", "Bone_L.004_034"], 0), "R": (["Bone_R.001_041", "Bone_R.002_042", "Bone_R.003_00", "Bone_R.004_043"], .5)}
    b = beast(P, g, neck, "Bone.005_027", "Bone.007_029", tail, "Bone_02", base="Armature|ArmatureAction", u=.02, high=420, only=("hurt", "death"), legs=("Bone_L.001_031", "Bone_R.001_041"), slow=1.5)
    ang = []
    for L, _ in LEG.values(): p = [b.base[b.n(k)][[2, 1], 3] for k in L]; ang.append([np.arctan2(*(p[i + 1] - p[i])[::-1]) for i in range(3)])
    neutral = np.angle(np.exp(1j * np.array(ang)).mean(0))
    def gait(T, reach, lift, bob, lean):
        def fn(b, u):
            b.bend(neck, "x", 5 * wave(2 * u, .1) + lean); b.bend(neck, "y", -4 * wave(u, .1)); [b.turn(b.g.kids(b.n(k)), b.at(k), "y", 4.2 * wave(u, -.07 * j)) for j, k in enumerate(tail)]; b.turn(b.g.kids(b.n("Bone_02")), b.at("Bone_02"), "y", 3 * wave(u)); b.turn(b.g.kids(b.n("Bone_02")), b.at("Bone_02"), "z", 3 * wave(u, .25))
            for s_, (L, ph) in LEG.items():
                hip, knee, ank, toe = L; p = (u + ph) % 1; st = .6; sw = max(0, (p - st) / (1 - st)); f = (1 - 2 * p / st) if p < st else (-1 + 2 * ez(0, 1, sw)); h = np.sin(sw * np.pi) if p >= st else 0
                # put the foot where a step would have it and bend the leg to reach
                H = b.at(hip); tgt = np.array([H[2] - 16 + reach * f, b.base[b.n(toe)][1, 3] + lift * h]); J_ = [b.at(k)[[2, 1]] for k in L]; seg = [J_[i + 1] - J_[i] for i in range(3)]; ln = [np.hypot(*q) for q in seg]; now = [np.arctan2(q[1], q[0]) for q in seg]
                end = lambda a: np.array([H[2], H[1]]) + sum(l * np.array([np.cos(q), np.sin(q)]) for l, q in zip(ln, a)); fit = least_squares(lambda a: np.concatenate([(end(a) - tgt) / 9, (a - neutral - np.array([0, -.55 * h, .35 * h])) * np.array([.7, .8, 1.1])]), neutral).x
                for i in range(3): q = b.at(L[i]); e = b.at(L[i + 1]); d = np.degrees(np.arctan2(e[1] - q[1], e[2] - q[2]) - fit[i]); b.turn(b.g.kids(b.n(L[i])), q, "x", (d + 180) % 360 - 180)
                # the toes stay flat while they're down and hang while they're not
                F_ = b.G[b.n(toe)][:3, :3]; F0 = b.base[b.n(toe)][:3, :3]; r = Rot.from_matrix(F0 @ np.linalg.inv(F_)); e_ = r.as_rotvec(degrees=True)[0]; b.turn(b.g.kids(b.n(toe)), b.at(toe), "x", e_ * b.fwd + 38 * h)
            b.move([0, bob * (wave(2 * u, .15) - 1), 0])
        return T, fn
    T, f = gait(2.0, 125, 62, 7, 0); b.make("walk", T, f); T, f = gait(1.15, 175, 110, 13, -8); b.make("run", T, f)

A = "ArmatureAction"
WHO = {
    "longneck": lambda P, g: beast(P, g, [f"Bone.00{k}_0{k + 1}" for k in range(3, 9)] + ["Bone.009_010", "Bone.010_011"], "Bone.011_012", None, ["Bone.014_030", "Bone.015_031", "Bone.016_032", "Bone.017_033", "Bone.018_034", "Bone.019_035", "Bone.020_036", "Bone.021_037"], "Bone_01", base="Armature|ArmatureAction", u=.02, high=2.4, bite=1.8, down=64, legs=("Bone.l_016", "Bone.r_023", "Bone.l.004_019", "Bone.r.004_026"), slow=1.8),
    "spikeback": lambda P, g: beast(P, g, ["Bone.003_04", "Bone.004_05"], "Bone.005_06", None, [f"Bone.0{k:02d}_0{k + 16}" for k in (8, 9, 10, 11, 12, 13)], "Bone_01", base="Armature|ArmatureAction", u=.02, high=2.7, down=34, legs=("Bone.L_09", "Bone.R_015", "Bone.L.003_012", "Bone.R.003_018"), slow=1.2),
    "mudjaw": lambda P, g: beast(P, g, ["Bone.003_04"], "Bone.004_05", "Bone.014_08", ["Bone.006_037", "Bone.007_038", "Bone.008_039", "Bone.009_040", "Bone.010_041", "Bone.011_042"], "Bone_01", base="Armature|ArmatureAction", u=.02, high=2, down=26, bite=.9, legs=("Bone.L.010_014", "Bone.R.010_024", "Bone.L_043", "Bone.R_053")),
    "duchess": duchess,
    "mega": lambda P, g: beast(P, g, ["Spine_1_022", "Spine_2_023"], "Head_024", "Jaw_025", ["Tail_1_012", "Tail_2_013", "Tail_3_014", "Tail_4_015"], "Pelvis_02", fwd=-1, base="Idle", high=2.4, wide=.3, down=36, legs=("Leg_1_L_04", "Leg_1_R_049"), only=("attack", "hurt", "death")),
    "police": lambda P, g: folk(P, g, {"idle": "Idle_Loop", "run": "Jog_Fwd_Loop", "attack": "Punch_Cross", "shoot": "Pistol_Shoot", "hurt": "Hit_Chest", "death": "Death01"}, nodes=True),
    "zcop": lambda P, g: folk(P, g, {"idle": "Zombie_Idle_Loop", "attack": "Zombie_Scratch", "hurt": "Hit_Chest", "death": "Death01"}),
    "zhaz": lambda P, g: folk(P, g, {"hurt": "Hit_Chest", "death": "Death01"}), "zsol": lambda P, g: folk(P, g, {"hurt": "Hit_Head"}), "zold": lambda P, g: folk(P, g, {"hurt": "Hit_Chest", "death": "Death01"}),
    "oni": lambda P, g: folk(P, g, {"attack": "Zombie_Scratch", "hurt": "Hit_Chest", "death": "Death01"}, nodes=True),
}
def magma(P, g): return beast(P, g, ["DEF-spine.009_010", "DEF-spine.010_011"], "DEF-spine.011_012", None, [], None, base="Idle", high=.55, down=40, wide=.2, bite=1.0, only=("attack", "hurt", "death"))
def turtle(P, g):
    b = Body(P, g)
    def swim(b, u):
        for s_, d in (("L", 1), ("R", -1)):
            sh = f"shoulder_{s_}_body_rig"; k = b.g.kids(b.n(sh)); f = wave(u); b.turn(k, b.at(sh), "z", d * (30 * f + 6)); b.turn(k, b.at(sh), "x", 26 * wave(u, .25)); b.turn(k, b.at(sh), "y", d * -14 * wave(u, .22)); w = f"wrist_{s_}_body_rig"; b.turn(b.g.kids(b.n(w)), b.at(w), "z", d * 20 * wave(u, -.16)); t = f"thigh_{s_}_body_rig"; b.turn(b.g.kids(b.n(t)), b.at(t), "y", d * 13 * wave(u, .4)); b.turn(b.g.kids(b.n(t)), b.at(t), "z", d * 9 * wave(u, .1))
        b.bend(["neckBase_body_rig"], "x", 5 * wave(u, .3)); b.bend(["head_body_rig"], "x", -4 * wave(u, .3)); b.bend(["tailBase_body_rig"], "y", 8 * wave(u)); b.whole("x", 3.5 * wave(u, .1), b.at("root_bone_body_rig"))
    b.make("swim", 3.4, swim)
def bloop(P, g):
    b = Body(P, g); front = [f"Bone.00{k}_0{k}" for k in (3, 4, 5)]; back = ["Bone.007_07", "Bone.008_08", "Bone.009_09"]
    def swim(b, u):
        b.whole("x", 2.5 * wave(u, .15), b.at("Bone.003_03")); [b.turn(b.g.kids(b.n(k)), b.at(k), "x", 5 * wave(u, -.12 * j)) for j, k in enumerate(back)]; [b.turn(b.g.kids(b.n(k)), b.at(k), "x", 11 * wave(u, -.5)) for k in ("Bone.010.L_010", "Bone.010.R_013")]; b.bend(front, "y", 7 * wave(u, .3))
        for s_, d in (("L_016", 1), ("R_019", -1)): k = f"Bone.009.{s_}"; b.turn(b.g.kids(b.n(k)), b.at(k), "z", d * 26 * wave(u, .4)); b.turn(b.g.kids(b.n(k)), b.at(k), "x", 14 * wave(u, .15))
    b.make("swim", 9, swim)
WHO.update(magma=magma, turtle=turtle, bloop=bloop, longtooth=lambda P, g: beast(P, g, ["bn_Neck.7_7", "bn_Neck1.8_8", "bn_Neck2.9_9"], "bn_Head.10_10", "bn_Jaw.11_11", [f"bn_Tail0{k + 1}.{67 + k}_{67 + k}" for k in range(1, 8)], "bn_Spine.4_4", base="idle", u=0, high=1.1, down=40, bite=1.25, wide=.25, legs=("bn_LeftUpLeg.45_45", "bn_RightUpLeg.56_56"), only=("attack", "hurt", "death"), slow=1.2))
if __name__ == "__main__":
    k, src, who = sys.argv[1:4]; g = Glb(src, int(os.environ.get("SKIN", -1))); P = Pack(k); assert P.h["bones"] == len(g.joints), (P.h["bones"], len(g.joints)); WHO[who](P, g); P.save()
