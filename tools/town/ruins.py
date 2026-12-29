# Packs the real-looking ruins (buildings, a car, junk, a dumpster) into one file, each just as it came but lighter.
# Usage: python3 ruins.py <folder with the .glb files> <out.bin> [a file with the add() lines for another pack]
import bpy, io, json, struct, sys, os, numpy as np
from PIL import Image
D, OUT = sys.argv[1:3]; LIST = sys.argv[3] if len(sys.argv) > 3 else None; CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}; blobs, off, items, mats, seen = [], 0, {}, [], {}
def put(b):
    global off
    b += b"\0" * (-len(b) % 4); at = [off, len(b)]; blobs.append(b); off += len(b); return at
def mat4(n):
    if "matrix" in n: return np.array(n["matrix"], float).reshape(4, 4).T
    x, y, z, w = n.get("rotation", [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); M = np.eye(4); M[:3, :3] = R * np.array(n.get("scale", [1, 1, 1])); M[:3, 3] = n.get("translation", [0, 0, 0]); return M
def add(name, file, keep, size, tall=None, long=None, drop=(), split=0, turn=0, sheet=0, clip=None, only=None, nob=False):
    r = open(f"{D}/{file}.glb", "rb").read(); n = struct.unpack("<I", r[12:16])[0]; J = json.loads(r[20:20 + n]); B = r[28 + n:]
    def acc(i):
        a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); c = NC[a["type"]]; t = np.dtype(CT[a["componentType"]]); st = v.get("byteStride", 0)
        return np.stack([np.frombuffer(B, t, c, o + k * st) for k in range(a["count"])]) if st and st != t.itemsize * c else np.frombuffer(B, t, a["count"] * c, o).reshape(-1, c)
    def pic(t, s, mode="RGB"): v = J["bufferViews"][J["images"][J["textures"][t["index"]]["source"]]["bufferView"]]; im = Image.open(io.BytesIO(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert(mode); im.thumbnail((s, s), Image.LANCZOS); return im
    def webp(im, q=84): o = io.BytesIO(); im.save(o, "WEBP", quality=q, method=6); return put(o.getvalue())
    for m_ in J.get("materials", []):  # older files keep their color under another name
        q_ = m_.get("extensions", {}).get("KHR_materials_pbrSpecularGlossiness")
        if q_: m_["pbrMetallicRoughness"] = {"baseColorFactor": q_.get("diffuseFactor", [1, 1, 1, 1]), "metallicFactor": 0, "roughnessFactor": .8, **({"baseColorTexture": q_["diffuseTexture"]} if "diffuseTexture" in q_ else {})}
    N = J["nodes"]; by = {}
    def walk(i, M):
        M = M @ mat4(N[i])
        if "mesh" in N[i] and (only is None or i in only):
            for p in J["meshes"][N[i]["mesh"]]["primitives"]:
                m = p.get("material", -1); nm = J["materials"][m]["name"] if m >= 0 else ""
                if any(nm.startswith(d) for d in drop): continue
                a = p["attributes"]; P = acc(a["POSITION"]).astype(float) @ M[:3, :3].T + M[:3, 3]; Q = acc(a["NORMAL"]).astype(float) @ np.linalg.inv(M[:3, :3]); Q /= np.maximum(np.linalg.norm(Q, axis=1, keepdims=True), 1e-9); U = acc(a["TEXCOORD_0"]).astype(float) if "TEXCOORD_0" in a else np.zeros((len(P), 2)); I = acc(p["indices"]).reshape(-1).astype(int) if "indices" in p else np.arange(len(P)); by.setdefault(m, []).append((P, Q, U, I))
        for c in N[i].get("children", []): walk(c, M)
    for i in J["scenes"][J.get("scene", 0)]["nodes"]: walk(i, np.eye(4))
    A = np.concatenate([q[0] for L in by.values() for q in L]); lo, hi = A.min(0), A.max(0)
    if clip: lo, hi = np.percentile(A, clip, axis=0), np.percentile(A, 100 - clip, axis=0)
    s = tall / (hi[1] - lo[1]) if tall else long / max(hi[0] - lo[0], hi[2] - lo[2]); mid = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]); c, z = np.cos(turn), np.sin(turn); R = np.array([[c, 0, z], [0, 1, 0], [-z, 0, c]]); out = {}
    # a model with dozens of small pictures gets them all on one sheet, so it draws in one go
    where = {}
    if sheet:
        K = [m for m in by if m >= 0 and "baseColorTexture" in J["materials"][m].get("pbrMetallicRoughness", {})]; g = int(np.ceil(np.sqrt(len(by)))); W = Image.new("RGB", (sheet, sheet)); cs = sheet // g
        for k, m in enumerate(by): pb = J["materials"][m].get("pbrMetallicRoughness", {}) if m >= 0 else {}; im = pic(pb["baseColorTexture"], cs * 2).resize((cs, cs), Image.LANCZOS) if m in K else Image.new("RGB", (cs, cs), tuple(int(255 * min(1, max(0, v)) ** (1 / 2.2)) for v in pb.get("baseColorFactor", [.5, .5, .5, 1])[:3])); W.paste(im, (k % g * cs, k // g * cs)); where[m] = (k % g, k // g, g)
        mats.append({"n": name, "c": webp(W), "m": 0, "rr": 0.86}); one = len(mats) - 1
    for m, L in by.items():
        if sheet: mi = one
        else:
            M_ = J["materials"][m] if m >= 0 else {}; pb = M_.get("pbrMetallicRoughness", {}); e = {"n": f"{name}{m}", "k": [round(v, 3) for v in pb.get("baseColorFactor", [.6, .6, .6, 1])[:3]], "m": pb.get("metallicFactor", 1), "rr": pb.get("roughnessFactor", 1)}; cut = M_.get("alphaMode", "OPAQUE") != "OPAQUE"
            key_ = (file, m, size, nob)
            if key_ in seen: mi = seen[key_]
            else: seen[key_] = len(mats); mi = None
        if not sheet and mi is None:
            if "baseColorTexture" in pb: e["c"] = webp(pic(pb["baseColorTexture"], size, "RGBA" if cut else "RGB"))
            if cut: e["cut"] = 1
            if "normalTexture" in M_ and not nob: e["b"] = webp(pic(M_["normalTexture"], size // 2), 80)
            if "metallicRoughnessTexture" in pb and not nob: e["r"] = webp(pic(pb["metallicRoughnessTexture"], size // 2), 78)
            mats.append(e); mi = len(mats) - 1
        for P, Q, U, I in L:
            P = (P - mid) * s @ R.T; Q = Q @ R.T; T3 = I.reshape(-1, 3)
            if keep < 0.99 and len(T3) > 60:
                _, one_, back = np.unique((P * 2e3).round().astype(np.int64), axis=0, return_index=True, return_inverse=True); t = back.reshape(-1)[I].reshape(-1, 3); ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t = t[ok]; src = T3[ok]; me = bpy.data.meshes.new("m"); me.from_pydata(P[one_].tolist(), [], t.tolist())
                if len(me.polygons) == len(t):
                    uv = me.uv_layers.new(name="u"); uv.data.foreach_set("uv", U[src.reshape(-1)].reshape(-1)); o = bpy.data.objects.new("o", me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; d = o.modifiers.new("d", "DECIMATE"); d.ratio = keep; bpy.ops.object.modifier_apply(modifier="d"); me = o.data; me.calc_loop_triangles(); co = np.array([v.co[:] for v in me.vertices]); ul = me.uv_layers[0].data; P2, U2, F2 = [], [], []
                    for q in me.loop_triangles: P2 += [co[v] for v in q.vertices]; U2 += [ul[l].uv[:] for l in q.loops]; F2 += [q.normal[:]] * 3
                    from scipy.spatial import cKDTree
                    P2, U2, F2 = np.array(P2), np.array(U2), np.array(F2); Q = Q[cKDTree(np.hstack([P, Q * .15])).query(np.hstack([P2, F2 * .15]))[1]]; P, U, I = P2, U2, np.arange(len(P2)); bpy.data.objects.remove(o)
            if sheet: gx, gy, g = where[m]; U = (np.clip(U % 1.0001, .004, .996) + [gx, gy]) / g
            q = out.setdefault(mi, [[], [], [], [], 0]); q[0].append(P); q[1].append(Q); q[2].append(U); q[3].append(I + q[4]); q[4] += len(P)
    groups = [(name, None)]
    if split:  # a row of things: cut it up where the gaps are
        ax = split - 1; C = np.sort(np.concatenate([x for q in out.values() for x in q[0]])[:, ax]); gaps = np.argsort(np.diff(C))[-3:]; cuts = [-1e9, *np.sort((C[gaps] + C[gaps + 1]) / 2), 1e9]; groups = [(f"{name}{k + 1}", (cuts[k], cuts[k + 1], ax)) for k in range(len(cuts) - 1)]
    for gname, rng in groups:
        parts, box, tris = [], [], 0
        for mi, (P, Q, U, I, _) in out.items():
            P, Q, U, I = map(np.concatenate, (P, Q, U, I))
            if rng: k = P[I.reshape(-1, 3)].mean(1)[:, rng[2]]; I = I.reshape(-1, 3)[(k > rng[0]) & (k <= rng[1])].reshape(-1)
            if not len(I): continue
            key, first, ix = np.unique(np.hstack([(P[I] * 1e3).round(), (Q[I] * 12).round(), (U[I] * 4e3).round()]).astype(np.int64), axis=0, return_index=True, return_inverse=True); parts.append([mi, P[I][first], Q[I][first], U[I][first], ix.reshape(-1)]); box.append(P[I]); tris += len(I) // 3
        A = np.concatenate(box); lo, hi = A.min(0), A.max(0); mv = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) if rng else np.zeros(3); items[gname] = {"s": [round(float(max(abs((A - mv)[:, 0]))), 2), round(float(hi[1] - mv[1]), 2), round(float(max(abs((A - mv)[:, 2]))), 2)], "p": [[mi, len(P), len(ix), put((P - mv).astype("<f4").tobytes()), put(U.astype("<f4").tobytes()), put(ix.astype("<u2" if len(P) < 65536 else "<u4").tobytes()), put(np.hstack([(Q * 127).round(), np.zeros((len(Q), 1))]).astype(np.int8).tobytes())] for mi, P, Q, U, ix in parts]}; print(gname, items[gname]["s"], tris, "tris", len(parts), "parts", flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
if LIST: exec(open(LIST).read())
else:
    add("block", "abandoned_building", 1, 1024, tall=30); add("shop", "old_building__lowpoly", 1, 1024, tall=10.5); add("flats", "nyc_building", .5, 768, tall=15); add("ruin", "a_deserted_ruined_building", 1, 1024, tall=12); add("shack", "abandoned_house", .4, 1024, tall=5.6); add("fuel", "abandoned_gas_station", .5, 0, long=60, sheet=2048)
    add("car", "abandoned_car_-_bmw_e30_sedan", .32, 1024, long=4.5); add("dumpster", "dumpster", 1, 512, tall=1.55); add("barrier", "concrete_with_fence", 1, 1024, tall=2.9); add("snag", "realistic_cracked_tree_game-ready_prop", .7, 768, tall=7); add("junk", "junk_and_scraps_package", .9, 512, tall=1.5, drop=("Root",), sheet=1024)
h = json.dumps({"mats": mats, "items": items}, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(OUT, "wb").write(struct.pack("<I", len(h)) + h + b"".join(blobs)); print("done", off, len(mats), "mats")
