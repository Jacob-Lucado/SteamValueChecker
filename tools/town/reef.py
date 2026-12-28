# Packs the 130 sea creatures: colors on the corners instead of pictures, small enough that the whole sea is one download.
# Usage: python3 reef.py <pack.glb> <out.bin>
import json, re, struct, sys, numpy as np
r = open(sys.argv[1], "rb").read(); n = struct.unpack("<I", r[12:16])[0]; J = json.loads(r[20:20 + n]); B = r[28 + n:]; CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def A(i):
    a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; t = np.dtype(CT[a["componentType"]]); c = NC[a["type"]]; return np.ndarray((a["count"], c), t, B, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or t.itemsize * c, t.itemsize)).copy()
up = {c: i for i, q in enumerate(J["nodes"]) for c in q.get("children", [])}
def M(q):
    if "matrix" in q: return np.array(q["matrix"]).reshape(4, 4).T
    x, y, z, w = q.get("rotation", [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(q.get("scale", [1, 1, 1])); m = np.eye(4); m[:3, :3] = R; m[:3, 3] = q.get("translation", [0, 0, 0]); return m
G = lambda i: (G(up[i]) if i in up else np.eye(4)) @ M(J["nodes"][i]); by = {}
for i, q in enumerate(J["nodes"]):
    if "mesh" not in q: continue
    m = re.match(r"Fish_(\d+)_(.+?)_(Body|Tail|[A-Za-z0-9]+)$", q["name"]); key = int(m[1]); g = G(i)
    for p in J["meshes"][q["mesh"]]["primitives"]:
        a = p["attributes"]; P = A(a["POSITION"]).astype(float) @ g[:3, :3].T + g[:3, 3]; N = A(a["NORMAL"]).astype(float) @ np.linalg.inv(g[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        if "COLOR_0" in a: C = A(a["COLOR_0"]); C = C[:, :3] / (255 if C.dtype == np.uint8 else 65535 if C.dtype == np.uint16 else 1)
        else: C = np.tile(J["materials"][p["material"]].get("pbrMetallicRoughness", {}).get("baseColorFactor", [1, 1, 1, 1])[:3], (len(P), 1))
        glow = 1 if "Emissive" in J["materials"][p["material"]]["name"] else 0; by.setdefault(key, [m[2], []])[1].append((P, N, C, A(p["indices"]).reshape(-1).astype(int), glow))
out, blob, off = [], [], 0
for k in sorted(by):
    name, L = by[k]; P = np.concatenate([l[0] for l in L]); N = np.concatenate([l[1] for l in L]); C = np.concatenate([np.c_[l[2], np.full(len(l[0]), l[4])] for l in L]); I = []; b = 0
    for l in L: I.append(l[3] + b); b += len(l[0])
    I = np.concatenate(I); lo, hi = P.min(0), P.max(0); size = (hi - lo).max(); P = (P - (lo + hi) / 2) / size; d = [(P * 32000 * 2).clip(-32767, 32767).round().astype("<i2").tobytes(), (N * 127).round().astype("i1").tobytes(), (np.sqrt(C.clip(0, 1)) * 255).round().astype("u1").tobytes(), I.astype("<u2").tobytes()]; at = []
    for x in d: x += b"\0" * (-len(x) % 4); at.append(off); blob.append(x); off += len(x)
    out.append([re.sub(r"_", " ", name), len(P), len(I), at, [round(float(v / size), 3) for v in hi - lo]])
h = json.dumps(out, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); raw = struct.pack("<I", len(h)) + h + b"".join(blob); import brotli; d = brotli.compress(raw, quality=11, lgwin=24); open(sys.argv[2], "wb").write(d); print(len(out), len(raw), len(d)); print([(i, o[0], o[1], o[4]) for i, o in enumerate(out)])
