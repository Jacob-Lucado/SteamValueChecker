# Bakes Quaternius' animated animals (CC0) into one small file: a skinned mesh each, and its bones' places for every frame of every move.
# Run: python3 beasts.py <enemy FBX folder> <fish FBX folder> <folder with the farm, monster and robot packs> <out file>
import bpy, sys, os, json, struct, numpy as np
from mathutils import Matrix
C = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # up is y, and they face -z
WHAT = dict(frog=("Frog", 0, .42), rat=("Rat", 0, .3), snake=("Snake_angry", 0, .52), spider=("Spider", 0, .4), wasp=("Wasp", 0, .5), dolphin=("Dolphin", 1, .32), koi=("Fish1", 1, .28), tang=("Fish2", 1, .3), clown=("Fish3", 1, .3), manta=("Manta ray", 1, .5), shark=("Shark", 1, .36), whale=("Whale", 1, .85),
    bolt=("Animated_Robot_by_Quaternius/FBX/Robot", 2, .23), drake=("Monster_Pack_Animated_by_Quaternius/FBX/Dragon", 2, 1.5), bonesman=("Monster_Pack_Animated_by_Quaternius/FBX/Skeleton", 2, .5), bat=("Monster_Pack_Animated_by_Quaternius/FBX/Bat", 2, .4),
    **{k: ("Farm_Animals_Animated__by_Quaternius/FBX/" + f, 2, z) for k, f, z in (("cow", "Cow", .42), ("horse2", "Horse", .42), ("llama", "Llama", .36), ("pig", "Pig", .36), ("pug", "Pug", .26), ("sheep", "Sheep", .36), ("zebra", "Zebra", .42))})
PAINT = {"Black": "#2b2d3c", "Material": "#3a3550", "Material.001": "#e0403a", "Grey": "#6a6478", "Pink": "#ff9fae", "Green": "#6fc23a", "DarkGreen": "#2f9a6a", "LightGreen": "#9fe0a0", "DarkRed": "#a8322e", "Teeth": "#fff2d8", "Purple": "#4a2450", "Yellow": "#ffc62e", "Red": "#ff4a4a", "Orange": "#ff7a22", "LightBlue": "#a8ecff", "Outline": "#2a2830", "Stripes": "#fff6e8"}
PAINT2 = dict(dolphin=dict(Top="#6f94b8", Bottom="#e4eef6"), shark=dict(Top="#5a7896", Bottom="#eaf0f4"), whale=dict(Top="#4a66a8", Bottom="#d8e4f0"), manta=dict(Top="#3f5fae", Bottom="#f0f4fa"), koi=dict(Top="#ff7a3a", Bottom="#fff0e0", Fins="#ffc87a"), tang=dict(Body="#2f5cf0", Fins="#ffd83a", Front="#5aa8ff"), clown=dict(Body="#ff7a22"),
    bolt=dict(Main="#ffb21e", Grey="#5b6480", Black="#1d2238"), drake=dict(Main="#3f8f5a", Wings="#e0663a", Belly="#f0d9a0", Claws="#2a2830", Eyes="#ffe04a"), bonesman=dict(Skeleton="#efe6d0"), bat=dict(Main="#5a4a86", Belly="#8a76b8", Black="#1c1a28", Nose="#e88a9a", Eyes="#ffd84a"), cow=dict(White="#fbf6ee", Black="#2f2c36", Pink="#f0a8a8"), pug=dict(Beige="#e8c48e", Brown="#4a3226"))
hx = lambda s: [int(s[i:i + 2], 16) for i in (1, 3, 5)]
head, blob = {}, b""
def put(a):
    global blob; blob += b"\0" * (-len(blob) % 4); at = len(blob); blob += a.tobytes(); return [at, a.size]
for name, (f, fish, S) in WHAT.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=os.path.join(sys.argv[1 + fish], f + ".fbx")); arm = next(o for o in bpy.data.objects if o.type == "ARMATURE" and o.name != "EyeArmature"); W = Matrix.Scale(S, 4) @ C; arm.data.pose_position = "REST"; bpy.context.view_layer.update()
    P, N, K, I, G, X, seen, used = [], [], [], [], [], [], {}, []; Aw0 = arm.matrix_world.copy()
    def bone(b):
        if b not in used: used.append(b)
        return used.index(b)
    for ob in [o for o in bpy.data.objects if o.type == "MESH"]:
        me = ob.data; me.shade_smooth(); me.set_sharp_from_angle(angle=.75); me.calc_loop_triangles(); gn = [g.name for g in ob.vertex_groups]; Mw = W @ ob.matrix_world; Nw = Mw.to_3x3().inverted().transposed(); stiff = ob.parent_bone if ob.parent_type == "BONE" else "Head" if ob.name == "Eyes" else None
        for t in me.loop_triangles:
            mn = me.materials[t.material_index].name; m = mn.split(".0")[0] if mn != "Material.001" else mn; bc = me.materials[t.material_index].diffuse_color[:3]; col = PAINT2.get(name, {}).get(m) or (PAINT.get(m) if fish < 2 else None) or "#%02x%02x%02x" % tuple(int(round(max(0, min(1, v)) ** (1 / 2.2) * 255)) for v in bc)
            for l in t.loops:
                v = me.loops[l].vertex_index; n = (Nw @ me.corner_normals[l].vector).normalized() if t.use_smooth else (Nw @ t.normal).normalized(); key = (ob.name, v, m, round(n.x, 1), round(n.y, 1), round(n.z, 1))
                if key not in seen:
                    seen[key] = len(P); P.append(Mw @ me.vertices[v].co); N.append(n); K.append(hx(col)); g = [(1, stiff)] if stiff else sorted(((q.weight, gn[q.group]) for q in me.vertices[v].groups if gn[q.group] in arm.data.bones and q.weight > .01), reverse=True)[:4] or [(1, arm.data.bones[0].name)]; s = sum(q[0] for q in g) or 1; w = [int(round(q[0] / s * 255)) for q in g] + [0] * (4 - len(g)); w[0] += 255 - sum(w); G.append([bone(q[1]) for q in g] + [0] * (4 - len(g))); X.append(w)
                I.append(seen[key])
    bones = used; arm.data.pose_position = "POSE"
    P = np.array([p[:] for p in P]); lo = 0 if fish == 1 or name == "wasp" else P[:, 1].min(); H = dict(v=len(P)); sc = float(np.abs(P).max()) * 1.6 / 32000; H["s"] = sc; H["p"] = put((P / sc).round().astype(np.int16)); H["n"] = put((np.array([n[:] for n in N]) * 127).round().astype(np.int8)); H["c"] = put(np.array(K, np.uint8)); H["g"] = put(np.array(G, np.uint8)); H["w"] = put(np.array(X, np.uint8)); H["i"] = put(np.array(I, np.uint16)); H["b"] = len(bones); H["box"] = [round(float(x), 2) for x in (*P.min(0), *P.max(0))]; H["m"] = {}
    sce = bpy.context.scene; Wi = W.inverted(); Aw = arm.matrix_world
    for a in [q for q in bpy.data.actions if len(q.name) > 3]:
        arm.animation_data_create(); arm.animation_data.action = a
        if hasattr(arm.animation_data, "action_slot") and len(getattr(a, "slots", [])): arm.animation_data.action_slot = a.slots[0]
        f0, f1 = a.frame_range; n = max(2, int(round((f1 - f0) / 2)) + 1); out = []
        for q in range(n):
            t = f0 + (f1 - f0) * q / (n - 1); sce.frame_set(int(t), subframe=t - int(t)); dg = bpy.context.evaluated_depsgraph_get(); ae = arm.evaluated_get(dg)
            for b in bones: m = W @ ae.matrix_world @ ae.pose.bones[b].matrix @ arm.data.bones[b].matrix_local.inverted() @ Aw0.inverted() @ Wi; out += [m[r][c] * 12000 if c < 3 else m[r][c] / (sc * 2) for r in range(3) for c in range(4)]
        H["m"][a.name.split("|")[-1].split("_")[-1].lower()] = put(np.clip(np.array(out), -32700, 32700).round().astype(np.int16).reshape(n, -1)) + [n, round((f1 - f0) / 24, 3)]
    head[name] = H; print(name, H["v"], len(I) // 3, len(bones), H["box"], {k: v[2:] for k, v in H["m"].items()})
h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(sys.argv[4], "wb").write(struct.pack("<I", len(h)) + h + blob)
