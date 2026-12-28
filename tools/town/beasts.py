# Bakes Quaternius' animated animals (CC0) into one small file: a skinned mesh each, and its bones' places for every frame of every move.
# Run: python3 beasts.py <enemy FBX folder> <fish FBX folder> <out file>
import bpy, sys, os, json, struct, numpy as np
from mathutils import Matrix
C = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # up is y, and they face -z
WHAT = dict(frog=("Frog", 0, .42), rat=("Rat", 0, .3), snake=("Snake_angry", 0, .52), spider=("Spider", 0, .4), wasp=("Wasp", 0, .5), dolphin=("Dolphin", 1, .32), koi=("Fish1", 1, .28), tang=("Fish2", 1, .3), clown=("Fish3", 1, .3), manta=("Manta ray", 1, .5), shark=("Shark", 1, .36), whale=("Whale", 1, .85))
PAINT = {"Black": "#2b2d3c", "Material": "#3a3550", "Material.001": "#e0403a", "Grey": "#6a6478", "Pink": "#ff9fae", "Green": "#6fc23a", "DarkGreen": "#2f9a6a", "LightGreen": "#9fe0a0", "DarkRed": "#a8322e", "Teeth": "#fff2d8", "Purple": "#4a2450", "Yellow": "#ffc62e", "Red": "#ff4a4a", "Orange": "#ff7a22", "LightBlue": "#a8ecff", "Outline": "#2a2830", "Stripes": "#fff6e8"}
PAINT2 = dict(dolphin=dict(Top="#6f94b8", Bottom="#e4eef6"), shark=dict(Top="#5a7896", Bottom="#eaf0f4"), whale=dict(Top="#4a66a8", Bottom="#d8e4f0"), manta=dict(Top="#3f5fae", Bottom="#f0f4fa"), koi=dict(Top="#ff7a3a", Bottom="#fff0e0", Fins="#ffc87a"), tang=dict(Body="#2f5cf0", Fins="#ffd83a", Front="#5aa8ff"), clown=dict(Body="#ff7a22"))
hx = lambda s: [int(s[i:i + 2], 16) for i in (1, 3, 5)]
head, blob = {}, b""
def put(a):
    global blob; blob += b"\0" * (-len(blob) % 4); at = len(blob); blob += a.tobytes(); return [at, a.size]
for name, (f, fish, S) in WHAT.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=os.path.join(sys.argv[2 if fish else 1], f + ".fbx")); ob = next(o for o in bpy.data.objects if o.type == "MESH"); arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); me = ob.data; me.shade_smooth(); me.set_sharp_from_angle(angle=.75); me.calc_loop_triangles(); W = Matrix.Scale(S, 4) @ C
    bones = [b.name for b in arm.data.bones]; bi = {b: i for i, b in enumerate(bones)}; gn = [g.name for g in ob.vertex_groups]; P, N, K, I, G, X, seen = [], [], [], [], [], [], {}; Mw = W @ ob.matrix_world; Nw = Mw.to_3x3().inverted().transposed(); up_ = {}
    for t in me.loop_triangles:
        m = me.materials[t.material_index].name.split(".0")[0] if me.materials[t.material_index].name != "Material.001" else "Material.001"; col = PAINT2.get(name, {}).get(m) or PAINT.get(m) or "#ffffff"
        for l in t.loops:
            v = me.loops[l].vertex_index; n = (Nw @ me.corner_normals[l].vector).normalized() if t.use_smooth else (Nw @ t.normal).normalized(); key = (v, m, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key not in seen:
                seen[key] = len(P); P.append(Mw @ me.vertices[v].co); N.append(n); K.append(hx(col)); g = sorted(((q.weight, bi.get(gn[q.group], 0)) for q in me.vertices[v].groups if gn[q.group] in bi), reverse=True)[:4] or [(1, 0)]; s = sum(q[0] for q in g) or 1; g += [(0, 0)] * (4 - len(g)); w = [int(round(q[0] / s * 255)) for q in g]; w[0] += 255 - sum(w); G.append([q[1] for q in g]); X.append(w)
            I.append(seen[key])
    P = np.array([p[:] for p in P]); lo = 0 if fish or name == "wasp" else P[:, 1].min(); H = dict(v=len(P)); sc = float(np.abs(P).max()) * 1.6 / 32000; H["s"] = sc; H["p"] = put((P / sc).round().astype(np.int16)); H["n"] = put((np.array([n[:] for n in N]) * 127).round().astype(np.int8)); H["c"] = put(np.array(K, np.uint8)); H["g"] = put(np.array(G, np.uint8)); H["w"] = put(np.array(X, np.uint8)); H["i"] = put(np.array(I, np.uint16)); H["b"] = len(bones); H["box"] = [round(float(x), 2) for x in (*P.min(0), *P.max(0))]; H["m"] = {}
    sce = bpy.context.scene; Wi = W.inverted(); Aw = arm.matrix_world
    for a in bpy.data.actions:
        arm.animation_data_create(); arm.animation_data.action = a
        if hasattr(arm.animation_data, "action_slot") and len(getattr(a, "slots", [])): arm.animation_data.action_slot = a.slots[0]
        f0, f1 = a.frame_range; n = max(2, int(round((f1 - f0) / 2)) + 1); out = []
        for q in range(n):
            t = f0 + (f1 - f0) * q / (n - 1); sce.frame_set(int(t), subframe=t - int(t)); dg = bpy.context.evaluated_depsgraph_get(); ae = arm.evaluated_get(dg)
            for b in bones: m = W @ Aw @ ae.pose.bones[b].matrix @ arm.data.bones[b].matrix_local.inverted() @ Aw.inverted() @ Wi; out += [m[r][c] * 12000 if c < 3 else m[r][c] / (sc * 2) for r in range(3) for c in range(4)]
        H["m"][a.name.split("|")[-1].split("_")[-1].lower()] = put(np.clip(np.array(out), -32700, 32700).round().astype(np.int16).reshape(n, -1)) + [n, round((f1 - f0) / 24, 3)]
    head[name] = H; print(name, H["v"], len(I) // 3, len(bones), H["box"], {k: v[2:] for k, v in H["m"].items()})
h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(sys.argv[3], "wb").write(struct.pack("<I", len(h)) + h + blob)
