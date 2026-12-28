# Turns Quaternius' Universal Animation Library (CC0) into moves for Hometown's short-legged, big-headed cast.
# Run: python3 motion.py <UAL1.glb> <UAL2.glb> <out file>. Rotations are carried over joint by joint, and the hips are scaled to our legs.
import json, struct, sys, math, numpy as np
AT = np.array([[0, .98, 0], [0, 1.13, 0], [0, 1.27, 0], [0, 1.52, .012], [-.185, 1.425, .005], [-.375, 1.215, .015], [-.55, 1.02, -.005], [.185, 1.425, .005], [.375, 1.215, .015], [.55, 1.02, -.005], [-.1, .925, 0], [-.115, .49, -.012], [-.12, .09, .02], [.1, .925, 0], [.115, .49, -.012], [.12, .09, .02]])
UP = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14]
SRC = ["pelvis", "spine_02", "spine_03", "Head", "upperarm_l", "lowerarm_l", "hand_l", "upperarm_r", "lowerarm_r", "hand_r", "thigh_l", "calf_l", "foot_l", "thigh_r", "calf_r", "foot_r"]
TIP = {4: ("lowerarm_l", 5), 5: ("hand_l", 6), 7: ("lowerarm_r", 8), 8: ("hand_r", 9), 10: ("calf_l", 11), 11: ("foot_l", 12), 13: ("calf_r", 14), 14: ("foot_r", 15)}
HIPS, LEGS = .535, .445  # where our hips sit and how long our legs are
FPS = 24
def qm(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def mq(m):
    t = np.trace(m)
    if t > 0: s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(1e-9, 1 + m[i, i] - m[j, j] - m[k, k])) * 2; q = [0] * 4; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q); return q / np.linalg.norm(q)
def between(a, b): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
Y = np.diag([-1., 1., -1.])
def slerp(a, b, k):
    d = a @ b
    if d < 0: b, d = -b, -d
    if d > .9995: q = a + (b - a) * k; return q / np.linalg.norm(q)
    t = math.acos(d); return (math.sin((1 - k) * t) * a + math.sin(k * t) * b) / math.sin(t)
def load(f, rest=False):
    raw = open(f, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; j = json.loads(raw[20:20 + n]); bin_ = raw[28 + n:]
    def acc(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; k = dict(SCALAR=1, VEC3=3, VEC4=4, MAT4=16)[a["type"]]; return np.frombuffer(bin_, np.float32, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    N = j["nodes"]; par = {c: i for i, q in enumerate(N) for c in q.get("children", [])}; ids = {q.get("name"): i for i, q in enumerate(N)}; sk = j["skins"][0]; ib = acc(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1); bind = {N[k]["name"]: np.linalg.inv(ib[i]) for i, k in enumerate(sk["joints"])}
    base = [(np.array(q.get("translation", [0, 0, 0]), float), np.array(q.get("rotation", [0, 0, 0, 1]), float)) for q in N]
    def world(pose, i, memo):
        if i in memo: return memo[i]
        t, r = pose[i]; R, P = qm(r), t
        if i in par: Rp, Pp = world(pose, par[i], memo); R, P = Rp @ R, Rp @ t + Pp
        memo[i] = (R, P); return memo[i]
    if rest:  # some files keep their resting pose on the bones themselves
        m0, bind = {}, {}
        for i, q in enumerate(N): R, P = world(base, i, m0); m = np.eye(4); m[:3, :3] = R; m[:3, 3] = P; bind[q.get("name")] = m
    out = {}; rot = lambda m: m[:3, :3] / np.linalg.norm(m[:3, :3], axis=0); B = {k: (Y @ rot(m) @ Y, Y @ m[:3, 3]) for k, m in bind.items()}
    A = [np.eye(3)] * 16
    for i, (tip, c) in TIP.items(): A[i] = between(AT[c] - AT[i], B[tip][1] - B[SRC[i]][1])
    A[6], A[9] = A[5], A[8]; k = LEGS / (B["thigh_l"][1][1] - B["foot_l"][1][1])
    for an in j["animations"]:
        ch = [(c["target"]["node"], c["target"]["path"], acc(an["samplers"][c["sampler"]]["input"])[:, 0], acc(an["samplers"][c["sampler"]]["output"])) for c in an["channels"] if c["target"]["path"] in ("translation", "rotation")]; T0 = min(c[2][0] for c in ch); T = max(c[2][-1] for c in ch) - T0; n = max(2, int(round(T * FPS)) + 1); fr = []; last = [None] * 16
        for f in range(n):
            t = T0 + f / (n - 1) * T; pose = [list(q) for q in base]
            for node, path, ts, vs in ch:
                i = int(np.clip(np.searchsorted(ts, t) - 1, 0, max(0, len(ts) - 2))); u = 0 if len(ts) < 2 else float(np.clip((t - ts[i]) / (ts[i + 1] - ts[i]), 0, 1)); a, b = vs[i].astype(float), vs[min(i + 1, len(vs) - 1)].astype(float); pose[node][0 if path == "translation" else 1] = a + (b - a) * u if path == "translation" else slerp(a, b, u)
            memo = {}; W = []; row = []
            for i in range(16): R, P = world(pose, ids[SRC[i]], memo); W.append(Y @ R @ Y @ B[SRC[i]][0].T @ A[i])
            P = (Y @ world(pose, ids["pelvis"], memo)[1] - B["pelvis"][1]) * k
            for i in range(16):
                q = mq(W[i] if UP[i] < 0 else W[UP[i]].T @ W[i])
                if last[i] is not None and last[i] @ q < 0: q = -q
                last[i] = q; row += [int(round(v * 32000)) for v in q]
            row += [int(round(v * 10000)) for v in P]; fr.append(row)
        out[an["name"]] = (T, np.array(fr, np.int16))
    return out
if __name__ == "__main__":
    all_ = {**load(sys.argv[1]), **load(sys.argv[2])}; all_.pop("A_TPose", None); KEEP = sys.argv[4].split(",") if len(sys.argv) > 4 else sorted(all_); head, body, at = {}, [], 0
    for k in KEEP: T, a = all_[k]; head[k] = [at, len(a), round(float(T), 3)]; at += len(a); body.append(a)
    data = np.concatenate(body); data = np.diff(np.vstack([np.zeros((1, data.shape[1]), np.int16), data]).astype(np.int32), axis=0).astype(np.int16)  # differences pack far smaller
    h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(sys.argv[3], "wb").write(struct.pack("<I", len(h)) + h + data.T.tobytes()); print(len(head), "moves", at, "frames"); print({k: v[2] for k, v in head.items()})
