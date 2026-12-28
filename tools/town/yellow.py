# Packs the yellow rooms and the hollow hound into one file for the game.
# Usage: python3 yellow.py <yellow rooms folder> <hound .glb> <hound textures folder> <out.bin>
import bpy, glob, io, json, os, struct, sys
import numpy as np
from PIL import Image

Y, HOUND, HTEX, OUT = sys.argv[1:5]
head, blobs, at = {"mods": {}, "tex": {}, "hound": {}}, [], 0


def put(b):
    global at
    b = bytes(b) + b"\0" * (-len(b) % 4)
    blobs.append(b); at += len(b)
    return [at - len(b), len(b)]


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def soup(o, M):
    """Every triangle of an object, sorted by material: spots, directions and texture spots."""
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data; N = M.to_3x3().inverted().transposed(); by = {}
    for t in me.loop_triangles:
        L = by.setdefault(me.materials[t.material_index].name, [])
        for li in t.loops:
            l = me.loops[li]; p = M @ me.vertices[l.vertex_index].co; n = (N @ me.corner_normals[li].vector).normalized(); u = uv[li].uv
            L.append((l.vertex_index, p.x, p.z, -p.y, n.x, n.z, -n.y, u[0], u[1]))
    return by


NAMES = {"Wall_4mH3_Plain": "wall", "Wall_4mH3_Worn": "worn", "DoorWall_4m_A": "door", "DoorLeaf_0p79x2p03m_Solid": "leaf", "Ceiling_4x4m_A": "lit", "Ceiling_2x4m_Plain": "tiles", "Floor_4x4m_A": "floor", "Floor_4x4m_B": "floor2"}
for f in sorted(glob.glob(Y + "/FBX/YellowRooms/*.fbx")):
    k = NAMES.get(os.path.basename(f)[:-4].replace("SM_RSG_YellowRooms_", ""))
    if not k: continue
    fresh(); bpy.ops.import_scene.fbx(filepath=f); o = [q for q in bpy.data.objects if q.type == "MESH"][0]; out = []
    for m, L in soup(o, o.matrix_world).items():
        a = np.array(L, np.float32)[:, 1:]; out.append([m.split(".")[0].replace("M_RSG_", ""), len(a), *put(a.tobytes())])
    head["mods"][k] = out; print(k, [(q[0], q[1]) for q in out])


def tex(name, path, size, q=88, near=False):
    im = Image.open(path).convert("RGB")
    if max(im.size) > size: im = im.resize((size, max(1, size * im.size[1] // im.size[0])), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=6, lossless=near); head["tex"][name] = put(b.getvalue()); print(name, im.size, len(b.getvalue()) // 1024, "KB")


T = Y + "/Textures/"
for n, s in [("YellowRooms/T_RSG_YellowRooms_Wallpaper", 1024), ("YellowRooms/T_RSG_YellowRooms_Carpet", 1024), ("YellowRooms/T_RSG_YellowRooms_Ceiling", 1024), ("YellowRooms/T_RSG_YellowRooms_DoorLeaf_0p79x2p03m_Solid", 1024), ("Shared/T_RSG_Common_Trim", 512), ("Shared/T_RSG_Common_DoorFrame_0p9x2p1m_A", 512), ("Shared/T_RSG_Common_LightPanel_0p6x1p2m_Recessed", 512), ("Shared/T_RSG_Metal_Grid", 256), ("Shared/T_RSG_Metal_Galvanized", 256)]:
    k = n.split("T_RSG_")[1]; tex(k, T + n + "_BaseColor.png", s); tex(k + "_n", T + n + "_Normal.png", s, 84)

# the hound: every point belongs to one bone, so the bones' moves are all it needs
fresh(); bpy.ops.import_scene.gltf(filepath=HOUND); rig = bpy.data.objects["hollow_hound_Rig"]; body = bpy.data.objects["hollow_hound"]
rig.data.pose_position = "REST"; bpy.context.view_layer.update()
g = {q.index: q.name for q in body.vertex_groups}; bones = [b.name for b in rig.data.bones]; own = [bones.index(g[max(v.groups, key=lambda q: q.weight).group]) for v in body.data.vertices]; parts = []
for m, L in soup(body, body.matrix_world).items():
    a = np.array([q[1:] for q in L], np.float32); b = np.array([own[q[0]] for q in L], np.uint8); parts.append([m.split(".")[0], len(a), put(a.tobytes()), put(b.tobytes())])
head["hound"]["parts"] = parts
from mathutils import Matrix
S = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); rig.data.pose_position = "POSE"; clips = {}; FPS = 15
bpy.context.scene.render.fps = 24
for act in bpy.data.actions:
    rig.animation_data_create(); rig.animation_data.action = act
    if hasattr(rig.animation_data, "action_slot") and act.slots: rig.animation_data.action_slot = act.slots[0]
    a0, a1 = act.frame_range; secs = (a1 - a0) / 30; n = max(2, round(secs * FPS)); fr = []
    for i in range(n + 1):
        f = a0 + (a1 - a0) * i / n; bpy.context.scene.frame_set(int(f), subframe=f - int(f)); W = rig.matrix_world
        for b in bones:
            M = S @ W @ rig.pose.bones[b].matrix @ rig.data.bones[b].matrix_local.inverted() @ W.inverted() @ S.inverted(); fr += [M[r][c] for r in range(3) for c in range(4)]
    clips[act.name.split("_hollow")[0]] = [n, round(secs, 3), *put(np.array(fr, np.float32).tobytes())]
head["hound"]["clips"] = clips; head["hound"]["bones"] = len(bones); print(clips)
for k in ("muscle_strands", "flesh_raw", "bone", "face_hound", "teeth"): tex("M_" + k, f"{HTEX}/{k}.png", 128, near=True)
j = json.dumps(head).encode(); j += b" " * (-len(j) % 4)
open(OUT, "wb").write(struct.pack("<I", len(j)) + j + b"".join(blobs)); print("total", at // 1024, "KB")
