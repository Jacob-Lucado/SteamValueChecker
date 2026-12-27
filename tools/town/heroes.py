import sys, os
import hero; from hero import *
import hairs, outfits, extras
LIB = {}
for mod in (hero, hairs, outfits, extras):  # the back pieces go in their own file: heroes.py <folder> satchel turtle crystals rotor phoenix
    for n in getattr(mod, "SHOW", []): LIB[n] = getattr(mod, n)
def lighter(k): # small sculpted parts don't need every triangle
    for j, (o, m, u) in enumerate(PARTS):
        n = len(o.data.polygons)
        if n > 1500: PARTS.pop(j); add(o.data, m, uv=u, smooth=None, mods=[("DECIMATE", dict(ratio=k))]); PARTS.insert(j, PARTS.pop())
def main():
    """heroes.py <folder> [names]: hero.bin holds what everybody uses, h_<name>.bin holds one character"""
    base, own = {}, {}; names = sys.argv[2:] or list(LIB)
    for n in names:
        reset(); LIB[n](); c = n[:2] in ("c_", "c2", "c3", "c4") and "_" in n; lighter(.42 if c else .62); finish(n, floor=False, ao=18, dist=.16, out=own.setdefault(n.split("_")[1], {}) if c else base)
    if base: kit.pack({"h_" + k: v for k, v in base.items()}, sys.argv[1] + "/hero.bin"); print("base", os.path.getsize(sys.argv[1] + "/hero.bin"))
    for k, v in own.items(): kit.pack(v, f"{sys.argv[1]}/h_{k}.bin"); print(k, os.path.getsize(f"{sys.argv[1]}/h_{k}.bin"))
if __name__ == "__main__": main()
