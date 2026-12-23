# Turns the rendered rooms into the two files the game reads, and packs the models. Run: python3 pack.py <work folder> <game folder>
import sys, os, numpy as np, brotli, shutil
from PIL import Image
from scipy.ndimage import gaussian_filter
W, OUT = sys.argv[1:3]
for n in ("desk", "floor", "fridge", "pc"):
    p = f"{W}/rooms/{n}.npy"
    if not os.path.exists(p): continue
    a = np.maximum(np.load(p), 0); h, w = a.shape[:2]; a = np.roll(a, -w // 4, 1)  # the track runs toward -z, a quarter turn round
    k = float(min(24, np.percentile(a, 99.9))); b = np.stack([gaussian_filter(a[..., c], (1.2, 1.2), mode=("nearest", "wrap")) for c in range(3)], -1); q = np.clip(b / k, 0, 1) ** .25 * 255 + np.random.RandomState(1).rand(h, w, 3) - .5; Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)).resize((1024, 512), Image.LANCZOS).save(f"{OUT}/{n}_room.webp", quality=90, method=6)
    s = np.stack([np.asarray(Image.fromarray(a[..., c]).resize((256, 128), Image.BOX)) for c in range(3)], -1); s = s.mean(-1, keepdims=True) * .5 + s * .5; m = np.maximum(s.max(-1), 1e-6); e = np.ceil(np.log2(m)); rgbe = np.dstack([np.clip(s / 2. ** e[..., None] * 256, 0, 255), e + 128]).astype(np.uint8)
    open(f"{OUT}/{n}_light.bin.br", "wb").write(brotli.compress(np.float32(k).tobytes() + rgbe[::-1].tobytes(), quality=11))
for f in os.listdir(f"{W}/tex"): shutil.copy(f"{W}/tex/{f}", OUT)
shutil.copy(f"{W}/atlas.webp", OUT)
for f in os.listdir(f"{W}/out"): 
    if f.endswith(".bin") and f != "extra.bin": open(f"{OUT}/{f}.br", "wb").write(brotli.compress(open(f"{W}/out/{f}", "rb").read(), quality=11, lgwin=22))
print(sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)) // 1024, "KB")
