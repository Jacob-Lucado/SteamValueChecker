# Desk Derby's modelling kit: small helpers over Blender (the bpy module) that build toy parts with rounded edges,
# bake soft shading into them, and pack them into one compact file the game reads.
# Coordinates are the game's: x right, y up, -z forward.
import bpy, bmesh, math, json, numpy as np
from mathutils import Vector, Matrix, Euler

pi = math.pi
def lin(c):
    c = c.lstrip("#"); v = [int(c[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v]
def M(c="#ffffff", r=.45, m=0., e=0., k=0., g=0): return dict(c=lin(c), r=r, m=m, e=e, k=k, g=g)
PARTS = []  # (object, material, uv kind)
WHITE = (2024 / 2048, 2024 / 2048)

def reset():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for x in (bpy.data.meshes, bpy.data.curves): 
        for d in list(x): x.remove(d)
    PARTS.clear()
def add(me, mat, p=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=40, uv=None, mods=()):
    o = bpy.data.objects.new("p", me); bpy.context.collection.objects.link(o)
    o.matrix_world = Matrix.LocRotScale(Vector(p), Euler(rot, "XYZ"), Vector(scale))
    for t, kw in mods:
        md = o.modifiers.new(t, t)
        for a, b in kw.items(): setattr(md, a, b)
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); m2 = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    m2.transform(o.matrix_world); 
    if o.matrix_world.determinant() < 0: m2.flip_normals()
    o.modifiers.clear(); o.data = m2; o.matrix_world = Matrix.Identity(4)
    m2.polygons.foreach_set("use_smooth", [True] * len(m2.polygons))
    if smooth is not None: m2.set_sharp_from_angle(angle=math.radians(smooth))
    PARTS.append((o, mat, uv)); return o
def bme(fn):
    b = bmesh.new(); fn(b); m = bpy.data.meshes.new("m"); b.normal_update(); b.to_mesh(m); b.free(); return m
BEV = lambda w, s=3: ("BEVEL", dict(width=w, segments=s, limit_method="ANGLE", angle_limit=math.radians(35), harden_normals=False, use_clamp_overlap=True))

def box(mat, p, s, b=.05, rot=(0, 0, 0), uv=None, taper=None, seg=3):
    def f(bm):
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
            if taper and v.co.y > 0: v.co.x *= taper; v.co.z *= taper
    o = add(bme(f), mat, p, rot, mods=[BEV(min(b, min(s) * .45), seg)] if b else [], uv=uv, smooth=30); 
    return o
def lathe(mat, p, prof, seg=48, rot=(0, 0, 0), uv=None, smooth=38, scale=(1, 1, 1)):
    """prof: (radius, height) from bottom to top, turned about y"""
    n = len(prof); v, fc = [], []
    for i in range(seg):
        a = 2 * pi * i / seg
        for r, y in prof: v.append((r * math.sin(a), y, r * math.cos(a)))
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1): fc.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    m = bpy.data.meshes.new("l"); m.from_pydata(v, [], fc)
    b = bmesh.new(); b.from_mesh(m); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=1e-6); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
    return add(m, mat, p, rot, scale, uv=uv, smooth=smooth)
def rnd(pts, rad=.05, n=4):
    """rounds the corners of a lathe profile"""
    out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        a, b, c = map(np.array, (a, b, c)); la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b); d = min(rad, la * .45, lc * .45); s, e = b + (a - b) / la * d, b + (c - b) / lc * d
        for i in range(n + 1): t = i / n; out.append(tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e))
    out.append(pts[-1]); return out
AX = dict(y=(0, 0, 0), x=(0, 0, -pi / 2), z=(pi / 2, 0, 0))
def cyl(mat, p, r, h, ax="y", b=.03, seg=40, r2=None, rot=None, uv=None):
    r2 = r if r2 is None else r2; b = min(b, h * .4, max(r, r2) * .6)
    return lathe(mat, p, rnd([(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)], b, 3), seg, rot or AX[ax], uv)
def sph(mat, p, r, sy=1, sz=1, rot=(0, 0, 0), seg=36, uv=None):
    return add(bme(lambda b: bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2, radius=r)), mat, p, rot, (1, sy, sz), smooth=None, uv=uv)
def spline(pts, n=8, closed=False):
    P = [np.array(q, float) for q in pts]; N = len(P); out = []
    for i in range(N if closed else N - 1):
        g = lambda k: P[k % N] if closed else P[max(0, min(N - 1, k))]
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for j in range(n): t = j / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    return out
def tube(mat, pts, r, seg=14, closed=False, curve=8, caps=True, uv=None):
    """a pipe through points; r is one radius or one per point"""
    P = spline(pts, curve, closed) if curve else [np.array(q, float) for q in pts]; n = len(P)
    R = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r) if isinstance(r, (list, tuple)) else [r] * n
    T = [(P[(i + 1) % n] - P[i - 1]) if closed else (P[min(n - 1, i + 1)] - P[max(0, i - 1)]) for i in range(n)]; T = [t / (np.linalg.norm(t) + 1e-9) for t in T]
    u = np.cross(T[0], (0, 1, 0)); u = u if np.linalg.norm(u) > .1 else np.cross(T[0], (1, 0, 0)); u /= np.linalg.norm(u); v, f = [], []
    for i in range(n):
        u = u - T[i] * u.dot(T[i]); u /= np.linalg.norm(u) + 1e-9; w = np.cross(T[i], u)
        for k in range(seg): a = 2 * pi * k / seg; v.append(tuple(P[i] + (u * math.cos(a) + w * math.sin(a)) * R[i]))
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(seg): q = (k + 1) % seg; f.append((i * seg + k, i * seg + q, j * seg + q, j * seg + k))
    if caps and not closed: f += [tuple(range(seg))[::-1], tuple((n - 1) * seg + k for k in range(seg))]
    m = bpy.data.meshes.new("t"); m.from_pydata(v, [], f); b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
    return add(m, mat, uv=uv, smooth=50)
def ring(mat, p, R, r, rot=(0, 0, 0), a0=0, a1=2 * pi, seg=48, rs=14, scale=(1, 1, 1)):
    """a hoop in the x-y plane (turn it with rot)"""
    full = abs(a1 - a0 - 2 * pi) < 1e-3; n = seg if full else max(6, int(seg * (a1 - a0) / 2 / pi)); m = Matrix.LocRotScale(Vector(p), Euler(rot), Vector(scale))
    return tube(mat, [tuple(m @ Vector((R * math.cos(a0 + (a1 - a0) * i / (n if full else n - 1)), R * math.sin(a0 + (a1 - a0) * i / (n if full else n - 1)), 0))) for i in range(n)], r, rs, full, 0)
def blob(mat, balls, vox=.03, it=8, ratio=.5, uv=None):
    """balls melted into one soft shape. ball: (x, y, z, r[, sy, sz])"""
    def f(b):
        for q in balls:
            x, y, z, r = q[:4]; sy, sz = (list(q[4:6]) + [1, 1])[:2]
            bmesh.ops.create_icosphere(b, subdivisions=4, radius=1, matrix=Matrix.LocRotScale(Vector((x, y, z)), None, Vector((r, r * sy, r * sz))))
    return add(bme(f), mat, smooth=None, uv=uv, mods=[("REMESH", dict(mode="VOXEL", voxel_size=vox)), ("SMOOTH", dict(factor=.7, iterations=it)), ("DECIMATE", dict(ratio=ratio))])
def loft(mat, secs, seg=28, sub=1, uv=None, smooth=None):
    """bodywork: sections front to back, (z, half width, half height, centre y[, squareness])"""
    v, f = [], []
    for s in secs:
        z, w, hh, y = s[:4]; e = 2 / (s[4] if len(s) > 4 else 2.6)
        for k in range(seg): a = 2 * pi * k / seg; c, q = math.cos(a), math.sin(a); v.append((math.copysign(abs(c) ** e, c) * w, y + math.copysign(abs(q) ** e, q) * hh, z))
    n = len(secs)
    for i in range(n - 1):
        for k in range(seg): q = (k + 1) % seg; f.append((i * seg + k, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + k))
    f += [tuple(range(seg))[::-1], tuple((n - 1) * seg + k for k in range(seg))]
    m = bpy.data.meshes.new("b"); m.from_pydata(v, [], f); b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
    return add(m, mat, uv=uv, smooth=smooth, mods=[("SUBSURF", dict(levels=sub, render_levels=sub))] if sub else [])
def plate(mat, poly, th, p=(0, 0, 0), rot=(0, 0, 0), b=.02, seg=2, uv=None):
    """a flat shape in x-y, th thick"""
    def f(bm):
        vs = [bm.verts.new((x, y, -th / 2)) for x, y in poly]; fc = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[fc]); bmesh.ops.translate(bm, vec=(0, 0, th), verts=[q for q in r["geom"] if isinstance(q, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(bme(f), mat, p, rot, uv=uv, mods=[BEV(b, seg)] if b else [], smooth=30)
FONT = {}
def text(mat, s, size, p, rot=(0, 0, 0), th=.02, font="/tmp/art/bebas.ttf"):
    if font not in FONT or FONT[font].name not in bpy.data.fonts: FONT[font] = bpy.data.fonts.load(font)
    c = bpy.data.curves.new("t", "FONT"); c.body = s; c.size = size; c.extrude = th / 2; c.align_x = "CENTER"; c.align_y = "CENTER"; c.font = FONT[font]; c.resolution_u = 3
    o = bpy.data.objects.new("t", c); bpy.context.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return add(m, mat, p, rot, smooth=30)
def spin(fn, n, a0=0):
    """copies what fn makes n times about y"""
    for i in range(n):
        k = len(PARTS); fn(i); m = Matrix.Rotation(a0 + 2 * pi * i / n, 4, "Y")
        for o, _, _ in PARTS[k:]: o.data.transform(m)
def turned(k, m):
    for o, _, _ in PARTS[k:]:
        o.data.transform(m)
        if m.determinant() < 0: o.data.flip_normals()
def move(p=(0, 0, 0), rot=(0, 0, 0), s=1): return Matrix.LocRotScale(Vector(p), Euler(rot), Vector((s, s, s)) if not isinstance(s, tuple) else Vector(s))
MX = Matrix.Scale(-1, 4, (1, 0, 0))
def mirror(fn):
    fn(); k = len(PARTS); fn(); turned(k, MX)

# ---- atlas: where each picture sits (pixels in 2048), and how it wraps onto a part ----
def uvs(me, kind):
    """kind: ('wrap', rect) round y, ('front', rect) flat onto x-y, ('top', rect) flat onto x-z, ('box', rect, scale) all sides"""
    n = len(me.loops); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); vi = np.empty(n, int); me.loops.foreach_get("vertex_index", vi)
    if kind is None: return np.tile(WHITE, (n, 1))
    t, (x, y, w, h) = kind[0], kind[1]; P = co[vi]; lo, hi = co.min(0), co.max(0); sz = np.maximum(hi - lo, 1e-6); q = (P - lo) / sz
    pn = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("normal", pn); pn = pn.reshape(-1, 3); lp = np.empty(n, int)
    for p in me.polygons: lp[p.loop_start:p.loop_start + p.loop_total] = p.index
    N = pn[lp]
    if t == "wrap":
        c = (lo + hi) / 2; u = np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]) / (2 * pi) + .5; mid = np.zeros(len(me.polygons)); 
        cen = np.empty(len(me.polygons) * 3); me.polygons.foreach_get("center", cen); cen = cen.reshape(-1, 3); mid = np.arctan2(cen[:, 0] - c[0], cen[:, 2] - c[2]) / (2 * pi) + .5; d = u - mid[lp]; u = u - np.round(d); u = np.clip(u, 0, 1); v = q[:, 1]
    elif t == "front": u, v = q[:, 0], q[:, 1]
    elif t == "back": u, v = 1 - q[:, 0], q[:, 1]
    elif t == "right": u, v = 1 - q[:, 2], q[:, 1]
    elif t == "left": u, v = q[:, 2], q[:, 1]
    elif t == "top": u, v = q[:, 0], 1 - q[:, 2]
    else:
        s = kind[2]; a = np.abs(N).argmax(1); u = np.where(a == 0, P[:, 2], P[:, 0]) * s; v = np.where(a == 1, P[:, 2], P[:, 1]) * s
        if len(kind) > 3: u, v = v, u
        o = kind[4] if len(kind) > 4 else 0; u, v = u + o, v + o * 1.7; f = lambda z: np.abs((z % 2) - 1); u, v = f(u), f(v)
    return np.stack([(x + 2 + u * (w - 4)) / 2048, (y + 2 + (1 - v) * (h - 4)) / 2048], 1)

def finish(name, floor=True, ao=24, dist=1.6, out={}, wide=9):
    """joins the parts, bakes how open each corner is to the sky, and returns packed arrays (solid parts, then glass)"""
    sc = bpy.context.scene; res = []
    for glass in (0, 1):
        ps = [q for q in PARTS if q[1]["g"] == glass]
        if not ps: res.append(None); continue
        rows = []
        for o, mat, uv in ps:
            me = o.data; me.calc_loop_triangles(); n = len(me.loops); a = np.empty(n * 3); me.corner_normals.foreach_get("vector", a); nr = a.reshape(-1, 3); vi = np.empty(n, int); me.loops.foreach_get("vertex_index", vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co)
            tr = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("loops", tr); rows.append([co.reshape(-1, 3)[vi], nr, uvs(me, uv), tr, mat, n, o])
        # openness: rays from every corner, straight out of Blender's own ray caster
        from mathutils.bvhtree import BVHTree
        V, F, base = [], [], 0
        for o, mat, _ in PARTS:
            if mat["g"] or mat["e"] > .3: continue
            me = o.data; V += [tuple(v.co) for v in me.vertices]; F += [tuple(i + base for i in p.vertices) for p in me.polygons]; base += len(me.vertices)
        lo = min((v[1] for v in V), default=0)
        if floor: V += [(-wide, lo, -wide), (wide, lo, -wide), (wide, lo, wide), (-wide, lo, wide)]; F.append((base, base + 1, base + 2, base + 3))
        bv = BVHTree.FromPolygons(V, F) if F else None; rs = np.random.RandomState(1); D = rs.normal(size=(ao, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
        P, NN, U, C, O, T, off = [], [], [], [], [], [], 0
        for co, nr, uv, tr, mat, n, o in rows:
            key = np.round(np.concatenate([co, nr], 1), 3); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); val = np.ones(len(first))
            if bv and not glass:
                for j, l in enumerate(first):
                    nv = nr[l]; d = D + nv * 1.02; d /= np.linalg.norm(d, axis=1)[:, None]; org = Vector(co[l] + nv * .012); hit = 0.
                    for q in d:
                        h = bv.ray_cast(org, Vector(q), dist)
                        if h[0] is not None: hit += 1 - (h[3] / dist) ** .7 * .85
                    val[j] = 1 - hit / ao
            P.append(co); NN.append(nr); U.append(uv); C.append(np.concatenate([np.tile(np.array(mat["c"]) ** (1 / 2.2), (n, 1)), np.clip(val[inv], 0, 1)[:, None]], 1)); O.append(np.tile([mat["r"], mat["m"], mat["e"], mat["k"]], (n, 1))); T.append(tr + off); off += n
        P, NN, U, C, O, T = map(np.concatenate, (P, NN, U, C, O, T)); s = float(np.abs(P).max())
        q = np.concatenate([np.round(P / s * 32767), np.round(NN * 127), np.round(U * 65535), np.round(np.clip(C, 0, 1) * 255), np.round(np.clip(O, 0, 1) * 255)], 1).astype(np.int32); uq, inv = np.unique(q, axis=0, return_inverse=True); T = inv.ravel()[T].reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        # put vertices in the order the triangles use them: it packs smaller and draws faster
        fl = T.ravel(); _, fi = np.unique(fl, return_index=True); order = fl[np.sort(fi)]; rm = np.empty(len(uq), int); rm[order] = np.arange(len(order)); res.append((s, uq[order], rm[T])) 
    out[name] = res; k = [(len(r[1]), len(r[2])) for r in res if r]; print(name, k, flush=True); return res
def pack(models, path):
    head, body, at = {}, [], 0
    def put(a):
        nonlocal at
        b = a.tobytes(); b += b"\0" * (-len(b) % 4); body.append(b); o = at; at += len(b); return o
    for n, res in models.items():
        head[n] = []
        for r in res:
            if not r: head[n].append(0); continue
            s, v, t = r; N = len(v); w = np.zeros((N, 4), np.int16); w[:, :3] = v[:, :3]; nn = np.zeros((N, 4), np.int8); nn[:, :3] = v[:, 3:6]
            head[n].append(dict(s=round(s, 5), n=N, i=int(t.size), w=int(N > 65535), at=[put(w), put(nn), put(v[:, 6:8].astype(np.uint16)), put(v[:, 8:12].astype(np.uint8)), put(v[:, 12:16].astype(np.uint8)), put(t.astype(np.uint32 if N > 65535 else np.uint16))]))
    h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
    with open(path, "wb") as f: f.write(np.uint32(len(h)).tobytes() + h + b"".join(body))
