# The rooms around each world, ray traced once into a picture that wraps all the way round. The game blurs it behind
# the track and lights every surface with it. Run: python3 rooms.py <out folder>
import bpy, math, sys, numpy as np, random
from mathutils import Vector
OUT = sys.argv[1]; pi = math.pi
def lin(c): return [((int(c[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 if int(c[i:i+2], 16) > 10 else int(c[i:i+2], 16) / 255 / 12.92 for i in (1, 3, 5)]
def mat(c="#888888", e=0, rough=.6, metal=0):
    m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*lin(c), 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if e: b.inputs["Emission Color"].default_value = (*lin(c), 1); b.inputs["Emission Strength"].default_value = e
    return m
# x right, y forward, z up; the camera sits at the start of the track
def box(p, s, m, rot=0, bev=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=(0, 0, rot)); o = bpy.context.object; o.scale = s; o.data.materials.append(m)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bev: d = o.modifiers.new("b", "BEVEL"); d.width = bev; d.segments = 3
    return o
def cyl(p, r, h, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=p, rotation=rot, vertices=40); bpy.context.object.data.materials.append(m)
def torus(p, R, r, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_torus_add(location=p, major_radius=R, minor_radius=r, rotation=rot, major_segments=64); bpy.context.object.data.materials.append(m)
def picture(p, s, fn, e, rot=0):
    n = 256; k = int(n * s[1] / s[0]); y, x = np.mgrid[0:k, 0:n] / np.array([k, n])[:, None, None]; px = np.ones((k, n, 4), np.float32); px[..., :3] = fn(x, y); i = bpy.data.images.new("p", n, k, float_buffer=True); i.pixels.foreach_set(px.ravel())
    m = mat("#000000"); t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = i; b = m.node_tree.nodes["Principled BSDF"]; m.node_tree.links.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = e
    bpy.ops.mesh.primitive_plane_add(size=1, location=p, rotation=(pi / 2, 0, rot)); o = bpy.context.object; o.scale = (s[0], s[1], 1); o.data.materials.append(m)
def start(cam=(0, 0, 3)):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 40; s.cycles.use_denoising = True; s.cycles.max_bounces = 4; s.render.resolution_x, s.render.resolution_y = 1280, 640; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .06; s.world = bpy.data.worlds.new("w"); s.world.use_nodes = True; s.world.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
    c = bpy.data.cameras.new("c"); c.type = "PANO"; c.panorama_type = "EQUIRECTANGULAR"; o = bpy.data.objects.new("c", c); o.location = cam; o.rotation_euler = (pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o; random.seed(4)
def shoot(n):
    s = bpy.context.scene; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"; s.view_settings.view_transform = "Raw"; s.render.filepath = f"{OUT}/{n}.exr"; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f"{OUT}/{n}.exr"); a = np.empty(1280 * 640 * 4, np.float32); i.pixels.foreach_get(a); np.save(f"{OUT}/{n}.npy", a.reshape(640, 1280, 4)[::-1, :, :3]); print("room", n, flush=True)
R = random

def desk():
    start((0, 0, 4)); W = mat("#5b5f86"); W2 = mat("#4a4470")
    box((0, 130, -1), (420, 300, 2), mat("#7a5a3c", rough=.3)); box((0, 190, 60), (420, 2, 260), W); box((-170, 0, 60), (2, 400, 260), W2); box((170, 0, 60), (2, 400, 260), W); box((0, -170, 60), (420, 2, 260), W2); box((0, 0, 150), (420, 420, 2), mat("#8d8a98"))
    # a very wide monitor at the far end, showing a sunset over mountains
    def sun(x, y):
        c = np.zeros(x.shape + (3,)); t = y[..., None]; c[:] = (1 - t) * np.array([1.6, .42, .28]) + t * np.array([.16, .1, .62]); d = np.hypot((x - .56) * 2.2, y - .42); c[d < .17] = (3.2, 1.9, .8); h = .3 + .14 * np.abs(np.sin(x * 9)) + .05 * np.sin(x * 31); c[y < h] = (.18, .06, .3); h = .16 + .12 * np.abs(np.sin(x * 6 + 1)); c[y < h] = (.04, .03, .13); return c
    box((0, 172, 52), (190, 4, 84), mat("#0b0c11", rough=.3), bev=2); picture((0, 169, 53), (182, 76), sun, 3.2); box((0, 172, 6), (50, 24, 3), mat("#0b0c11")); box((0, 176, 14), (12, 5, 24), mat("#0b0c11"))
    for s, c in ((-1, "#ff3bd0"), (1, "#22c8ff")): cyl((s * 116, 160, 20), 13, 40, mat("#14151c", rough=.3)); torus((s * 116, 147, 28), 8, .8, mat(c, 14), (pi / 2, 0, 0))
    box((0, 187, 104), (230, 1, 3), mat("#8a4dff", 26))
    # the window: low sun coming in from the right
    box((168, 40, 74), (1, 100, 84), mat("#ffb26b", 17)); [box((166.5, y, 74), (2, 3, 88), mat("#e8e2d8")) for y in (-11, 40, 91)]; [box((166.5, 40, z), (2, 104, 3), mat("#e8e2d8")) for z in (31, 74, 117)]; [box((164, y, 74), (5, 18, 100), mat("#7c4a5c"), bev=2) for y in (-26, 106)]
    # shelves on the left, packed
    for z in (34, 66, 98):
        box((-152, 50, z), (34, 170, 2.4), mat("#d8a566")); box((-136, 50, z - 1.6), (1, 168, .8), mat("#7a5cff", 20)); y = -30
        while y < 128: w = R.uniform(4, 10); hh = R.uniform(12, 25); box((-150, y + w / 2, z + 1 + hh / 2), (22, w * .92, hh), mat(R.choice(["#e0384f", "#2f7df0", "#ffc531", "#25b36b", "#f2eee4", "#7a4be8", "#ff7d2f", "#22242e"])), bev=.4); y += w + (R.random() < .2) * 8
    cyl((-104, 40, 36), 1.4, 72, mat("#20222a", metal=1, rough=.3)); bpy.ops.mesh.primitive_cone_add(radius1=16, radius2=8, depth=20, location=(-98, 40, 78)); bpy.context.object.data.materials.append(mat("#ffd9a0", 5)); 
    box((40, -120, 40), (60, 26, 110), mat("#1b1c26"), bev=8); box((40, -108, 40), (18, 6, 100), mat("#e02c4a"), bev=3); picture((-70, -168, 80), (60, 80), lambda x, y: np.stack([.7 + .3 * np.sin(x * 9), .2 + .3 * y, .5 + .4 * np.cos(y * 8)], -1), .35, pi)
    [box((x, -40, 148), (40, 5, 1), mat("#ffe6c4", 7)) for x in (-60, 60)]; shoot("desk")
def floor():
    start((0, 0, 4)); box((0, 60, -1), (700, 700, 2), mat("#150b33", rough=.5)); box((0, 0, 190), (700, 700, 2), mat("#0c0720")); [box(p, s, mat("#140a2c")) for p, s in (((0, 330, 90), (700, 2, 220)), ((0, -330, 90), (700, 2, 220)), ((-300, 0, 90), (2, 700, 220)), ((300, 0, 90), (2, 700, 220)))]
    C = ["#ff2f92", "#22d8ff", "#ffc531", "#8a4dff", "#35e08a", "#ff6a2f"]
    def cab(x, y, a, c):
        def P(dx, dy, z): return (x + dx * math.cos(a) - dy * math.sin(a), y + dx * math.sin(a) + dy * math.cos(a), z)
        k = R.choice(C); box(P(0, 0, 45), (30, 32, 90), mat("#15131f", rough=.3), a, 2); box(P(0, 4, 104), (30, 24, 30), mat("#15131f"), a, 2); s1, s2 = R.random() * 9, R.random() * 9
        picture(P(0, -16.8, 72), (24, 24), lambda x, y: np.stack([.5 + .5 * np.sin(x * 9 + s1), .4 + .4 * np.sin(y * 11 + s2), .7 + .3 * np.cos(x * 7 + y * 5)], -1) * (np.sin(x * 26 + s1) * np.sin(y * 24 + s2) > -.2)[..., None], 6, a); box(P(0, -9.4, 112), (28, 1, 13), mat(c, 13), a); [box(P(q * 15.4, -2, 60), (.8, 30, 1.2), mat(k, 18), a) for q in (-1, 1)]; box(P(0, -20, 54), (28, 12, 3), mat("#241c38"), a); [cyl(P(-8 + i * 6, -21, 56.5), 1.6, 1.6, mat(C[i], 6)) for i in range(4)]
    for i in range(9): cab(-150 + i * 37, 262 + 10 * abs(i - 4) * -.6, 0, C[i % 6])
    for i in range(9): cab(-226, 210 - i * 44, pi / 2, C[(i + 2) % 6]); cab(226, 210 - i * 44, -pi / 2, C[(i + 4) % 6])
    for i in range(6): cab(-120 + i * 48, -262, pi, C[(i + 1) % 6])
    for i in range(5): torus((0, -120 + i * 90, 168), 70 - (i % 2) * 24, 1.8, mat(C[i % 6], 34))
    for x in (-130, 130): box((x, 60, 176), (3, 520, 2), mat("#ff2f92" if x < 0 else "#22d8ff", 42))
    box((60, 60, 186), (60, 60, 1), mat("#ffd9f0", 12)); picture((0, 327, 160), (200, 40), lambda x, y: np.stack([np.ones_like(x), .15 + .4 * x, .7 + 0 * x], -1) * (np.abs(np.sin(x * 34)) > .35)[..., None], 9); shoot("floor")
def fridge():
    start((0, 0, 4)); W = mat("#eef4f8", rough=.35); [box(p, s, W) for p, s in (((0, 230, 60), (300, 4, 260)), ((-130, 40, 60), (4, 420, 260)), ((130, 40, 60), (4, 420, 260)), ((0, 40, 170), (300, 420, 4)))]; [box((s * 127, y, 60), (3, 5, 230), W, bev=1) for s in (-1, 1) for y in range(-120, 230, 22)]
    box((0, 40, -1), (300, 420, 2), mat("#cfeaf6", rough=.15)); box((0, 90, 92), (260, 250, 2.4), mat("#bfe4f4", rough=.1)); box((0, -34, 92), (262, 4, 6), mat("#ffffff", rough=.2), bev=1)
    [box((x, 60, 166), (16, 300, 3), mat("#eaf7ff", 17)) for x in (-70, 0, 70)]; box((0, 226, 52), (120, 2, 5), mat("#cfefff", 20)); [box((s * 126, 60, 76), (2, 220, 3), mat("#d8f3ff", 12)) for s in (-1, 1)]
    C = ["#e0253a", "#ffc531", "#2fae55", "#ff8b2b", "#2f7df0", "#ffffff", "#8a4d2f", "#ff6f9d"]
    for i in range(20): x = -116 + i * 12.2; h = R.uniform(24, 62); cyl((x, 204 + R.uniform(-9, 9), h / 2), R.uniform(4, 8), h, mat(R.choice(C), rough=.2)); cyl((x, 205, h + 3), 3, 7, mat("#fafafa"))
    for i in range(11): h = R.uniform(18, 44); box((-104 + i * 20.6, 170 + R.uniform(-20, 20), 94 + h / 2), (R.uniform(10, 17), 14, h), mat(R.choice(C), rough=.3), R.uniform(-.3, .3), 1)
    for s in (-1, 1):
        for i in range(8): h = R.uniform(20, 50); cyl((s * 112, -100 + i * 34, h / 2), R.uniform(6, 9), h, mat(R.choice(C), rough=.2))
    # the door is open behind you: a dim, warm kitchen
    box((0, -300, 60), (500, 4, 260), mat("#c98a55", 1.1)); box((90, -290, 100), (70, 4, 60), mat("#ffc98a", 9)); shoot("fridge")
def pc():
    start((0, 0, 4)); D = mat("#0d0f16", rough=.35, metal=.4); box((0, 60, -1), (320, 460, 2), mat("#07352f", rough=.4)); [box(p, s, D) for p, s in (((0, 270, 80), (320, 4, 260)), ((-140, 40, 80), (4, 480, 260)), ((0, 40, 190), (320, 480, 4)), ((0, -200, 80), (320, 4, 260)))]
    C = ["#ff2fb9", "#8a4dff", "#22b8ff", "#1ef0c0"]
    def fan(p, r, rot, c): torus(p, r, r * .06, mat(c, 26), rot); torus(p, r * .82, r * .03, mat(c, 12), rot); cyl(p, r * .26, 5, mat("#161922", rough=.3), rot); [box((p[0], p[1], p[2]), ((r * 1.7, 2, r * .2) if rot[0] else (2, r * 1.7, r * .2)), mat("#2b3042", rough=.4)).__setattr__("rotation_euler", ((0, a, 0) if rot[0] else (a, 0, 0))) for a in np.arange(5) * pi / 5 + .2]
    for i in range(3): fan((-84 + i * 84, 262, 84), 37, (pi / 2, 0, 0), C[i]); fan((-134, -60 + i * 90, 92), 36, (0, pi / 2, 0), C[i + 1]); torus((-60 + i * 60, 60 + i * 20, 186), 34, 2, mat(C[(i + 2) % 4], 22))
    # the graphics card, hanging overhead
    box((30, 110, 128), (180, 60, 16), mat("#1a1d28", rough=.25, metal=.6), bev=3); box((30, 78.5, 128), (170, 1, 4), mat("#ff2fb9", 24)); box((30, 110, 119.4), (150, 6, .6), mat("#22d8ff", 20))
    box((0, 236, 26), (70, 40, 52), mat("#aeb8c6", rough=.25, metal=1), bev=1); [box((74 + i * 9, 220, 20), (4, 60, 40), mat("#15171f", rough=.3), bev=.6) for i in range(4)]; [box((74 + i * 9, 220, 41), (4.2, 58, 3), mat(C[i], 26)) for i in range(4)]
    for i in range(16): cyl((-120 + R.random() * 60, 150 + R.random() * 100, 9), 5, 18, mat("#22304f" if i % 2 else "#b9c2cf", rough=.25, metal=.7))
    for i in range(9): bpy.ops.curve.primitive_bezier_curve_add(location=(100 + i * 3, -60, 60)); o = bpy.context.object; o.scale = (40, 90 + i * 6, 40); o.rotation_euler = (.6 + i * .06, .5, .4); o.data.bevel_depth = .05; o.data.materials.append(mat(R.choice(["#16181f", "#e0384f", "#f2f2f2"])))
    # the glass side: the evening room beyond it
    box((172, 40, 80), (2, 480, 260), mat("#2a2036", .5)); [box((168, R.uniform(-140, 240), R.uniform(30, 160)), (1, R.uniform(8, 26), R.uniform(8, 26)), mat(R.choice(["#ffb26b", "#ffd9a0", "#ff7a9d", "#7ab8ff"]), R.uniform(5, 16)), bev=0) for _ in range(16)]; box((0, 60, 182), (200, 200, 1), mat("#c8fff2", 2.4)); shoot("pc")
for f in (desk, floor, fridge, pc):
    if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]: f()
