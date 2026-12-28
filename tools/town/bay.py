# Packs a folder of small models that share a picture of flat colors: the color goes on the corners and the picture stays home.
# Usage: python3 bay.py <folder of .glb> <out.bin.br>. Sizes stay as they are in the files, sat on the ground and centered.
import json, struct, sys, glob, os, io, numpy as np, brotli
from PIL import Image
CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}; out, blob, off = {}, [], 0
SWORDS = dict(s10=["#cdeeff", "#86bdf0", "#3a5a8a", "#24304a", "#dff4ff"], s11=["#ffb070", "#e0482a", "#3a2420", "#6a2a1a", "#ffd23f"], s12=["#b4e68a", "#5f9a4a", "#6a4a2a", "#4a3420", "#e8c85a"], s13=["#e8485a", "#8a1a2a", "#2a1a22", "#4a1a2a", "#d8d0e0"], s14=["#fff0b0", "#f0b83a", "#fff8e0", "#8a5a2a", "#ff9a3a"], s15=["#c0b8ff", "#6a5ae0", "#2a2450", "#3a3560", "#ffe26a"], s16=["#dbe3ec", "#9ba8b8", "#7a5a3a", "#5a3a24", "#b8c2ce"], s17=["#4a4478", "#7a6cff", "#1a1830", "#2a2648", "#b9a8ff"], s18=["#ffd0e6", "#ff6fb0", "#ffffff", "#c03a7a", "#ff9ad0"], s19=["#8ff0e0", "#1f9a9a", "#e8d8a8", "#1f5a6a", "#f4fbff"])
for f in sorted(glob.glob(sys.argv[1] + "/*.glb")):
    r = open(f, "rb").read(); n = struct.unpack("<I", r[12:16])[0]; J = json.loads(r[20:20 + n]); B = r[28 + n:]; pics = {}
    def A(i): a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; t = np.dtype(CT[a["componentType"]]); c = NC[a["type"]]; return np.ndarray((a["count"], c), t, B, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or t.itemsize * c, t.itemsize)).copy()
    def pic(i):
        if i not in pics: v = J["bufferViews"][J["images"][J["textures"][i]["source"]]["bufferView"]]; pics[i] = np.asarray(Image.open(io.BytesIO(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB"))
        return pics[i]
    def M(q):
        if "matrix" in q: return np.array(q["matrix"]).reshape(4, 4).T
        x, y, z, w = q.get("rotation", [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(q.get("scale", [1, 1, 1])); m = np.eye(4); m[:3, :3] = R; m[:3, 3] = q.get("translation", [0, 0, 0]); return m
    PP, NN, CC, II, b = [], [], [], [], 0; UU = []
    def walk(i, m):
        global b
        q = J["nodes"][i]; m = m @ M(q)
        if "mesh" in q:
            for p in J["meshes"][q["mesh"]]["primitives"]:
                a = p["attributes"]; P = A(a["POSITION"]).astype(float) @ m[:3, :3].T + m[:3, 3]; N = A(a["NORMAL"]).astype(float) @ np.linalg.inv(m[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; mt = J["materials"][p["material"]] if "material" in p else {}; pb = mt.get("pbrMetallicRoughness", {}); C = np.tile(np.array(pb.get("baseColorFactor", [1, 1, 1, 1])[:3]) ** (1 / 2.2) * 255, (len(P), 1)); I = A(p["indices"]).reshape(-1).astype(int)
                if "baseColorTexture" in pb and "TEXCOORD_0" in a:
                    im = pic(pb["baseColorTexture"]["index"]); U = A(a["TEXCOORD_0"]).astype(float); mid = U[I.reshape(-1, 3)].mean(1); near = np.zeros((len(P), 2)); cnt = np.zeros(len(P)); np.add.at(near, I, np.repeat(mid, 3, 0)); np.add.at(cnt, I, 1); U = U * .8 + near / np.maximum(cnt, 1)[:, None] * .2; C = im[((U[:, 1] % 1) * im.shape[0]).astype(int) % im.shape[0], ((U[:, 0] % 1) * im.shape[1]).astype(int) % im.shape[1]].astype(float)
                elif "TEXCOORD_0" in a:  # the pier set came without its picture: every spot on it that's used gets a color, the biggest first
                    U = A(a["TEXCOORD_0"]).astype(float); T3 = I.reshape(-1, 3); area = np.linalg.norm(np.cross(P[T3[:, 1]] - P[T3[:, 0]], P[T3[:, 2]] - P[T3[:, 0]]), axis=1); cell = (U / .06).astype(int); u_, inv_ = np.unique(cell, axis=0, return_inverse=True); inv_ = inv_.reshape(-1); size = np.zeros(len(u_)); np.add.at(size, inv_[T3[:, 0]], area); rank = np.empty(len(u_), int); rank[np.argsort(-size)] = np.arange(len(u_)); nm = os.path.basename(f).lower()
                    pal = ["#8d8f94", "#777a82", "#a3a49f"] if "rock" in nm else ["#c9d3da", "#8f9aa3"] if "bucket" in nm else ["#d8d2c2", "#2f6ea8", "#9a6a3e", "#c8402e", "#39424c", "#bfe0ee"] if "boat" in nm and "oar" not in nm else ["#a87848", "#7d5532", "#c09262", "#5d3f26", "#59616b"]; C = np.array([[int(pal[k % len(pal)][j:j + 2], 16) for j in (1, 3, 5)] for k in rank], float)[inv_]; lab = np.unique((P * .37).round().astype(int)[:, [0, 2]], axis=0, return_inverse=True)[1].reshape(-1); C *= (.93 + .14 * ((lab * 0.618) % 1))[:, None]
                g = 1 if max(mt.get("emissiveFactor", [0])) > .1 else 0; UU.append(A(a["TEXCOORD_0"]).astype(float) if "TEXCOORD_0" in a else np.zeros((len(P), 2))); PP.append(P); NN.append(N); CC.append(np.c_[C, np.full(len(P), g)]); II.append((I.reshape(-1, 3)[:, ::-1].reshape(-1) if np.linalg.det(m[:3, :3]) < 0 else I) + b); b += len(P)
        for c in q.get("children", []): walk(c, m)
    for i in J["scenes"][J.get("scene", 0)]["nodes"]: walk(i, np.eye(4))
    P, N, C, I = map(np.concatenate, (PP, NN, CC, II)); nm = os.path.basename(f)[:-4]
    if nm in SWORDS:  # stood on the pommel, the grip at the middle, just over a meter long, and painted from its own five colors
        lo, hi = P.min(0), P.max(0); P -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; L_ = hi[1] - lo[1]; bins = [np.ptp(P[(P[:, 1] >= L_ * k / 24) & (P[:, 1] <= L_ * (k + 1) / 24 + .3)][:, 0]) if ((P[:, 1] >= L_ * k / 24) & (P[:, 1] <= L_ * (k + 1) / 24 + .3)).any() else 0 for k in range(24)]; g_ = int(np.argmax(bins)) / 24
        if (g_ > .5) != (nm in ("s10", "s11")): P[:, 1] = L_ - P[:, 1]; P[:, 0] *= -1; N[:, :2] *= -1; g_ = 1 - g_
        if nm in ("s10", "s11"): g_ = .27  # the blade's the widest part of these two
        guard = L_ * (g_ + .03); col = [np.array([int(c[j:j + 2], 16) for j in (1, 3, 5)], float) for c in SWORDS[nm]]; T3 = I.reshape(-1, 3); U_ = np.concatenate(UU); cell = np.unique((U_ / .05).astype(int), axis=0, return_inverse=True)[1].reshape(-1); up = P[:, 1] > guard + L_ * .05; C = np.zeros((len(P), 4))
        for c in np.unique(cell): m = cell == c; y = P[m][:, 1].mean(); C[m, :3] = col[int(c) % 2] if y > guard + L_ * .05 else col[2] if y > guard - L_ * .06 else col[3] if y > L_ * .06 else col[4]
        C[:, :3] *= (.9 + .2 * np.clip(P[:, 1:2] / L_, 0, 1)); P[:, 1] -= guard * .52; P *= 1.18 / L_; lo, hi = P.min(0), P.max(0); K = np.abs(P).max()
    else: lo, hi = P.min(0), P.max(0); P -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; K = np.abs(P).max()
    at = []
    for x in ((P / K * 32000).round().astype("<i2"), (N * 127).round().astype("i1"), C.round().clip(0, 255).astype("u1"), I.astype("<u2" if len(P) < 65536 else "<u4")): x = x.tobytes(); x += b"\0" * (-len(x) % 4); at.append(off); blob.append(x); off += len(x)
    out[os.path.basename(f)[:-4].replace("FB_", "")] = [len(P), len(I), at, float(K), [round(float(v), 3) for v in hi - lo]]
h = json.dumps(out, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); d = brotli.compress(struct.pack("<I", len(h)) + h + b"".join(blob), quality=11, lgwin=24); open(sys.argv[2], "wb").write(d); print(len(out), off, len(d)); print({k: (v[0], v[4]) for k, v in out.items()})
