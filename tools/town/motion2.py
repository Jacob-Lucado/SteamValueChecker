# A second set of moves for Hometown, from three more libraries, carried over the same way as motion.py does it.
# KayKit Character Animations by Kay Lousberg, Human Animations by Kevin Iglesias, and the Mythic Dragon Games animation library.
# Run: python3 motion2.py <kaykit Rig_Medium folder> <Kevin Iglesias glb folder> <Mythic Dragon Animations folder> <out file>
import json, struct, sys, glob, os, re, numpy as np, motion as M
def side(f): return {**{a + "_l": f(b, "l") for a, b in PARTS}, **{a + "_r": f(b, "r") for a, b in PARTS}}
PARTS = [("upperarm", 0), ("lowerarm", 1), ("hand", 2), ("thigh", 3), ("calf", 4), ("foot", 5)]
KK = {"pelvis": "hips", "spine_02": "spine", "spine_03": "chest", "Head": "head", **side(lambda b, s: ["upperarm", "lowerarm", "hand", "upperleg", "lowerleg", "foot"][b] + "." + s)}
KI = {"pelvis": "B-hips", "spine_02": "B-spine", "spine_03": "B-chest", "Head": "B-head", **side(lambda b, s: "B-" + ["upperArm", "forearm", "hand", "thigh", "shin", "foot"][b] + "." + s.upper())}
MD = {"pelvis": "Hips", "spine_02": "Spine", "spine_03": "Chest", "Head": "Head", **side(lambda b, s: ["UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"][b] + "." + s.upper())}
def load(f, names, want=None, rest=False):
    """Renames the bones to the ones motion.py knows, drops the clips nobody asked for, and hands it over."""
    raw = open(f, "rb").read(); n = struct.unpack("<I", raw[12:16])[0]; j = json.loads(raw[20:20 + n]); back = {v: k for k, v in names.items()}
    for q in j["nodes"]: q["name"] = back.get(q.get("name"), "~" + str(q.get("name")))
    if rest:  # exported lying down with a root that stands it back up; both cancel out, so neither is needed
        top = {i for i, q in enumerate(j["nodes"]) if q["name"] in ("~B-root", "~Rig")}
        for i in top: [j["nodes"][i].pop(k, None) for k in ("rotation", "translation", "scale")]
        for a in j["animations"]: a["channels"] = [c for c in a["channels"] if c["target"]["node"] not in top]
    j["animations"] = [a for a in j["animations"] if want is None or a["name"] in want]; h = json.dumps(j).encode(); h += b" " * (-len(h) % 4); t = "/tmp/motion2.glb"; open(t, "wb").write(raw[:12] + struct.pack("<I", len(h)) + raw[16:20] + h + raw[20 + n:]); return M.load(t, rest)
PICK_KK = "Lie_Down Lie_Idle Lie_StandUp Sit_Floor_Down Sit_Floor_Idle Sit_Floor_StandUp Push_Ups Sit_Ups Waving Cheering Fishing_Cast Fishing_Idle Fishing_Reeling Fishing_Struggling Fishing_Catch Digging Pickaxing Sawing Hammering Working_A Working_B Working_C Melee_2H_Attack_Chop Melee_2H_Attack_Slice Melee_2H_Attack_Spin Melee_1H_Attack_Jump_Chop Melee_Unarmed_Attack_Kick Hit_A Hit_B Dodge_Left Dodge_Right Dodge_Backward Ranged_Magic_Shoot Ranged_Magic_Summon Crawling Walking_Backwards Running_Strafe_Left Running_Strafe_Right".split()
if __name__ == "__main__":
    kk, ki, md, out = sys.argv[1:5]; got = {}
    for f in sorted(glob.glob(kk + "/*.glb")):
        for k, v in load(f, KK, set(PICK_KK)).items(): got["kk_" + k] = v
    for f in sorted(glob.glob(ki + "/*.glb")):
        n = os.path.basename(f)[:-4]
        if "Model" in n: continue
        a = list(load(f, KI, rest=True).values())
        if a: got["ki_" + re.sub(r"_+", "_", n.replace("Human", ""))] = a[0]
    for f in sorted(glob.glob(md + "/**/*.glb", recursive=True)):
        n = os.path.basename(f)[:-4]
        if re.match(r"(EMOTE|REACT|INTERACT|UNIVERSAL|SHARED_TURN|SCIFI_TECH_COMPUTER|SCIFI_ARMOR_ZERO)", n): a = list(load(f, MD).values()); got["md_" + n] = a[0]
    keep = open(sys.argv[5]).read().split() if len(sys.argv) > 5 else sorted(got); head, body, at = {}, [], 0
    for k in keep: T, a = got[k]; head[k] = [at, len(a), round(float(T), 3)]; at += len(a); body.append(a)
    d = np.concatenate(body); d = np.diff(np.vstack([np.zeros((1, d.shape[1]), np.int16), d]).astype(np.int32), axis=0).astype(np.int16); h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(out, "wb").write(struct.pack("<I", len(h)) + h + d.T.tobytes()); print(len(head), "moves", at, "frames"); print(" ".join(f"{k}:{v[2]}" for k, v in head.items()))
