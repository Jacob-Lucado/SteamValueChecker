# Works out, for every packed creature, how fast each walk really covers the ground, which moment of an attack is the blow, and which moves drift off somewhere.
# Writes public/town/gaits.js. Run it after packing or changing a creature. Usage: python3 gaits.py
import json, struct, glob, os, brotli, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, "../../public/town/world/"); OUT = {}; FPS = 20
AWAY = {"leather": ["fly", "glide", "attack"], "doorkeeper": ["walk"]}
def load(p):
    b = brotli.decompress(open(p, "rb").read()); n = struct.unpack("<I", b[:4])[0]
    try: h = json.loads(b[4:4 + n])
    except Exception: return None
    if "poses" not in h or "clips" not in h: return None
    D = 4 + n; w = h["bones"] * 8; raw = np.frombuffer(b[D + h["poses"][0]:D + sum(h["poses"])], "<i2").reshape(w, h["frames"]); P = ((np.cumsum(raw.astype(np.int64), 1) + 32768) % 65536 - 32768).astype(float); c = np.arange(w) % 8; P *= np.where(c < 4, 1 / 32000, np.where(c < 7, h["k"] / 32000, h["ks"] / 32000))[:, None]; X, J, V = [], [], []
    for m, v, i, p_, nn, uv, jo, we, ix in h["parts"]:
        x = np.frombuffer(b[D + p_[0]:D + sum(p_)], "<f4").reshape(-1, 3); st = max(1, len(x) // 700); X.append(x[::st]); J.append(np.frombuffer(b[D + jo[0]:D + sum(jo)], "<u2").reshape(-1, 4)[::st]); V.append(np.frombuffer(b[D + we[0]:D + sum(we)], "u1").reshape(-1, 4)[::st] / 255)
    X, J, V = map(np.concatenate, (X, J, V)); V = V / np.maximum(1e-6, V.sum(1, keepdims=True))
    def pose(f):
        Q = P[:, int(f)].reshape(-1, 8); q = Q[:, :4] / np.maximum(1e-9, np.linalg.norm(Q[:, :4], axis=1, keepdims=True)); o = np.zeros_like(X, float)
        for a in range(4): g = q[J[:, a]]; u = g[:, :3]; x = X * Q[J[:, a], 7:8]; t = 2 * np.cross(u, x); o += V[:, a:a + 1] * (x + g[:, 3:4] * t + np.cross(u, t) + Q[J[:, a], 4:7])
        return o
    return h, pose
for p in sorted(glob.glob(W + "*.bin.br")):
    k = os.path.basename(p)[:-7]; r = load(p)
    if not r: continue
    h, pose = r; ref = "idle" if "idle" in h["clips"] else next(iter(h["clips"])); B = pose(h["clips"][ref][0]); size = np.ptp(B, axis=0); big, tall = float(size.max()), float(size[1]); E = {"pace": {}, "blow": {}, "off": {}}
    for n, (at, F, T) in h["clips"].items():
        l = n.lower(); step = max(1, F // 40); fs = np.arange(at, at + F, step); S = np.stack([pose(f) for f in fs]); dt = step * T / max(1, F - 1)
        if any(q in l for q in ("walk", "run", "trot", "motion", "animation", "armatureaction", "creep", "charge")) and F > 6 and T < 12:
            lo = np.percentile(S[:, :, 1], .4); near = S[:, :, 1] < lo + tall * .035; both = near[1:] & near[:-1]; v = (S[1:] - S[:-1])[:, :, [0, 2]] / dt; still = np.abs((S[1:] - S[:-1])[:, :, 1]) / dt < big * .12; ok = both & still
            if ok.sum() > 40: m = np.linalg.norm(v[ok], axis=1); top = np.percentile(m, 92); d = np.median(v[ok][m > top * .35], axis=0); E["pace"][n] = round(float(np.hypot(*d)) / big, 4)
        if any(q in l for q in ("attack", "bite", "claw", "slam", "snap", "shoot", "latch", "lunge", "swoop", "punch")) and F > 5:
            v = np.linalg.norm(S[1:] - S[:-1], axis=2); s = np.sort(v, axis=1)[:, -max(3, v.shape[1] // 8):].mean(1); s = np.convolve(s, [.25, .5, .25], "same"); E["blow"][n] = round(float(min(.72, max(.12, (np.argmax(s) + 1) / (len(fs) - 1)))), 2)
        if n in AWAY.get(k, []): c = (S.min(1) + S.max(1)).mean(0) / 2 - (B.min(0) + B.max(0)) / 2; E["off"][n] = [round(float(q), 4) for q in c]
    E = {a: b for a, b in E.items() if b}
    if E: E["tall"] = round(tall / big, 3); OUT[k] = E; print(k, json.dumps(E)[:230])
open(os.path.join(HERE, "../../public/town/gaits.js"), "w").write("// How each creature's own moves really go: worked out from the files by tools/town/gaits.py, so don't edit this by hand.\n// pace: how much ground a walk covers a second, as a share of the creature's longest side. blow: when in an attack it lands. off: where a move wanders off to.\nexport const GAITS = " + json.dumps(OUT, separators=(",", ":")) + ";\n")
