# Packs the old furniture, the little rooms and the graveyard bits for Hush into one file, each just as it came.
# Usage: python3 frights.py <HorrorEssentials/Art> <VoxelGraveyard/Assets> <folder with the four rooms> <bone_pile.glb> <out.bin>
import bpy, glob, io, json, os, struct, sys, numpy as np
from PIL import Image
ART, YARD, ROOMS, BONES, OUT = sys.argv[1:6]; blobs, off, items, pics, mats = [], 0, {}, {}, []
def put(b):
    global off
    b += b"\0" * (-len(b) % 4); at = [off, len(b)]; blobs.append(b); off += len(b); return at
def pic(path, size, near=False):
    k = (path, size)
    if k not in pics:
        im = Image.open(path).convert("RGB"); im.thumbnail((size, size), Image.LANCZOS); o = io.BytesIO(); im.save(o, "WEBP", quality=84, lossless=near); pics[k] = put(o.getvalue())
    return pics[k]
def mat(name, c=None, n=None, near=False, size=512, e=0):
    for i, m in enumerate(mats):
        if m["n"] == name: return i
    m = {"n": name}
    if c: m["c"] = pic(c, size, near)
    if n: m["b"] = pic(n, size // 2)
    if near: m["near"] = 1
    if e: m["e"] = e
    mats.append(m); return len(mats) - 1
def add(name, path, tris, tex, tall=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); ext = path.rsplit(".", 1)[1].lower()
    if ext == "fbx": bpy.ops.import_scene.fbx(filepath=path)
    elif ext == "obj": bpy.ops.wm.obj_import(filepath=path)
    else: bpy.ops.import_scene.gltf(filepath=path)
    L = [o for o in bpy.context.scene.objects if o.type == "MESH" and "LOD" not in o.name.upper().replace("LOD0", "")]; total = sum(len(o.data.polygons) for o in L) * 1.6; by = {}
    for o in L:
        bpy.context.view_layer.objects.active = o
        if total > tris: m = o.modifiers.new("d", "DECIMATE"); m.ratio = max(0.06, tris / total); bpy.ops.object.modifier_apply(modifier="d")
        me = o.data; me.calc_loop_triangles(); W = np.array(o.matrix_world); co = np.array([v.co[:] for v in me.vertices]) @ W[:3, :3].T + W[:3, 3]; co = co[:, [0, 2, 1]] * [1, 1, -1]; uv = me.uv_layers[0].data if me.uv_layers else None
        for t in me.loop_triangles:
            q = by.setdefault((me.materials[t.material_index].name if me.materials and me.materials[t.material_index] else "x"), [])
            for v, l in zip(t.vertices, t.loops): q.append((*co[v], *(uv[l].uv[:] if uv else (0, 0))))
    A = np.concatenate([np.array(q) for q in by.values()]); lo, hi = A[:, :3].min(0), A[:, :3].max(0); s = tall / (hi[1] - lo[1]) if tall else 1; mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; parts = []
    for k, q in by.items():
        q = np.array(q); mi = tex(k)
        if mi is None: continue
        P = ((q[:, :3] - mid) * s).astype("<f4"); U = q[:, 3:].copy(); U[:, 1] = 1 - U[:, 1]; key, first, ix = np.unique(np.hstack([(P * 2e3).round(), (U * 4e3).round()]).astype(np.int64), axis=0, return_index=True, return_inverse=True); ix = ix.reshape(-1); parts.append([mi, len(first), len(ix), put(P[first].tobytes()), put(U[first].astype("<f4").tobytes()), put(ix.astype("<u2" if len(first) < 65536 else "<u4").tobytes())])
    b = ((hi - lo) * s / 2).round(2).tolist(); items[name] = {"s": [round(b[0], 2), round(b[1] * 2, 2), round(b[2], 2)], "p": parts}; print(name, items[name]["s"], sum(p[2] for p in parts) // 3, [m for m in by], flush=True)
imgs = [f for f in glob.glob(f"{ART}/**/*", recursive=True) if f.lower().endswith((".jpg", ".png"))]
def essentials(folder):
    F = [f for f in imgs if f"/{folder}/" in f]; print(folder, [os.path.basename(f) for f in F])
    def tex(k):
        k0 = k.split(".")[0].lower(); D = [f for f in F if "diff" in f.lower() or "col" in f.lower()]; D = sorted(D, key=lambda f: -len(os.path.commonprefix([os.path.basename(f).lower(), k0]))); N = [f for f in F if "nor" in f.lower()]
        if "glass" in k0: return None
        N = sorted(N, key=lambda f: -len(os.path.commonprefix([os.path.basename(f).lower(), k0]))); return mat(folder + ":" + (os.path.basename(D[0]) if D else k0), D[0] if D else None, N[0] if N else None, e=2 if "flame" in k0 else 0)
    return tex
for name, folder, tris, tall in (("rocker", "Rockingchair_01", 2600, 1.1), ("chair", "dining_chair_02", 2200, 1.0), ("table", "dining_table", 900, 0.8), ("frame", "hanging_picture_frame_01", 500, 0.9), ("bed", "old_bed_frame", 3000, 1.25), ("nightstand", "painted_wooden_nightstand", 500, 0.72), ("cabinet", "vintage_cabinet_01", 3400, 2.1), ("clock", "vintage_grandfather_clock_01", 2400, 2.3), ("oillamp", "vintage_oil_lamp", 1500, 0.42), ("radio", "vintage_radio_transceiver", 2600, 0.42), ("drawer", "vintage_wooden_drawer_01", 1400, 1.0), ("wheels", "wheelchair_01", 4200, 1.1), ("shelf", "wooden_bookshelf_worn", 1600, 2.1)):
    add(name, glob.glob(f"{ART}/Models/{folder}/*.fbx")[0], tris, essentials(folder), tall)
for name, f, tall in (("tree", "SM-1-Tree", 8.5), ("tomb_a", "SM-3-Tomb1", 1.5), ("tomb_b", "SM-4-Tomb2", 1.3), ("tomb_c", "SM-5-Tomb3", 1.4), ("raven", "SM-6-Raven", 0.55), ("fence", "SM-7-Fence", 1.7), ("pillar", "SM-8-Pillar", 2.6), ("igor", "SM-11-Igor_wSpade", 1.9), ("vghost", "SM-2-Ghost", 1.8), ("spade", "SM-10-Spade", 1.3)):
    add(name, f"{YARD}/{f}.obj", 1e9, lambda k, f=f: mat("vox" + f, f"{YARD}/{f}.png", near=True, size=256), tall)
for name, f in (("room_thirst", "Thirsty Corridor"), ("room_throne", "Kings Throne"), ("room_boss", "Boss Room"), ("room_trap", "TrappedRoom")):
    p = glob.glob(f"{ROOMS}/**/{f}.obj", recursive=True)[0]; add(name, p, 1e9, lambda k, p=p, f=f: mat("room" + f, p[:-3] + "png", near=True, size=256), 11)
bp = os.path.dirname(BONES); add("bones", BONES, 1e9, lambda k: mat("bp" + ("skull" if "skull" in k or "face" in k else "bone"), f"{bp}/bone_pile_{'face_skull' if 'skull' in k or 'face' in k else 'bone'}.png", near=True, size=256), 1.1)
for k in ("decrepit_wallpaper", "old_wood_floor", "peeling_painted_wall", "rough_pine_door", "ceiling_interior"): mat(k, f"{ART}/Textures/{k}.jpg", f"{ART}/Textures/{k}_normal.jpg", size=1024)
h = json.dumps({"items": items, "mats": mats}, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(OUT, "wb").write(struct.pack("<I", len(h)) + h + b"".join(blobs)); print("done", off)
