"""Finishes and modelling helpers shared by computer.py and officer.py."""
import math, os, random, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

OUT = os.path.abspath(next((a for a in sys.argv[1:] if not a.startswith("--")), "out"))
DRAFT = "--draft" in sys.argv
os.makedirs(OUT, exist_ok=True)
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
FONT = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "Archivo-Bold.ttf"))

# ---------- finishes: base colour, metalness, roughness, glow ----------
linear = lambda h: tuple((lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
FINISH = {
    "glow_gold": ((.7, .82, 1), 0, .5, 6), "glow_blue": ((.42, .56, 1), 0, .5, 5), "glow_white": ((.82, .89, 1), 0, .5, 1.2),
    "glow_lamp": ((1, .56, .23), 0, .35, 2.8),                 # opal glass, about 2500 K, lit at night only; pale (#e9edf8) when off
    "screen": ((.3, .4, .7), 0, .5, .9),
}
# Whites, silvers and the blues of the logo. The names say what a finish is used for, not its colour. src/lib/machine.ts uses the same list.
for name, colour, metal, rough in [
    # computer
    ("white", "#dce5fc", 0, .42), ("ink", "#11162b", 0, .45), ("blue", "#2746b8", 0, .42), ("board", "#121a44", 0, .4), ("steel", "#c6d0e6", 1, .3), ("shade", "#59637a", 1, .42),
    ("gold", "#cbd7f2", 1, .26), ("chip", "#171c30", 0, .5), ("rubber", "#aab6d2", 0, .7), ("silk", "#d3dcf5", 0, .6), ("black", "#1a2140", 0, .5), ("gunmetal", "#b9c4dc", 1, .38),
    ("alu", "#ccd5ea", 1, .3), ("smoke", "#d3dcf5", 0, .28), ("keycap", "#dde4f7", 0, .6),
    # classroom
    ("wall", "#dce3f6", 0, .92), ("tile", "#a0adca", 0, .38), ("wood", "#d3dbee", 0, .5), ("oak", "#b9c4de", 0, .55), ("slate", "#141c46", 0, .8), ("chalk", "#eff3ff", 0, .9),
    ("cork", "#aebce2", 0, .95), ("paper", "#e6ecfc", 0, .8), ("navy", "#17246b", 0, .6), ("red", "#3552b4", 0, .6), ("clay", "#8e9be0", 0, .65), ("mustard", "#d3dcf5", 0, .6), ("sky", "#bcd2f7", 0, 1),
]:
    FINISH[name] = (linear(colour), metal, rough, 0)
MATS = {}
def mat(name):
    if name in MATS: return MATS[name]
    colour, metal, rough, glow = FINISH[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if glow:
        b.inputs["Emission Color"].default_value = (*colour, 1)
        b.inputs["Emission Strength"].default_value = glow
    MATS[name] = m
    return m

# ---------- modelling helpers ----------
GROUPS = {}
def add(group, me, material, matrix=None):
    me.materials.clear(); me.materials.append(mat(material))
    ob = bpy.data.objects.new(group, me)
    if matrix is not None: ob.matrix_world = matrix
    scene.collection.objects.link(ob)
    GROUPS.setdefault(group, []).append(ob)
    return ob

def finish(ob, bevel=0, seg=2):
    for p in ob.data.polygons: p.use_smooth = True
    if bevel:
        m = ob.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = seg; m.limit_method = "ANGLE"; m.angle_limit = .6; m.harden_normals = True
    else:
        bpy.context.view_layer.objects.active = ob
        m = ob.modifiers.new("e", "EDGE_SPLIT"); m.split_angle = .6
    return ob

def box(group, material, x, y, z, w, d, h, bevel=.008, seg=2, rot=None):
    me = bpy.data.meshes.new("box"); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((w, d, h, 1))); bm.to_mesh(me); bm.free()
    M = Matrix.Translation((x, y, z))
    if rot: M = M @ rot
    return finish(add(group, me, material, M), min(bevel, min(w, d, h) * .45), seg)

AX = {"x": Matrix.Rotation(math.pi / 2, 4, "Y"), "y": Matrix.Rotation(math.pi / 2, 4, "X"), "z": Matrix.Identity(4)}
def cyl(group, material, x, y, z, r, h, axis="z", bevel=.006, n=40, r2=None):
    me = bpy.data.meshes.new("cyl"); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h); bm.to_mesh(me); bm.free()
    return finish(add(group, me, material, Matrix.Translation((x, y, z)) @ AX[axis]), bevel)

def ring(group, material, x, y, z, r, t, axis="y", n=72, m=10, flat=1):
    me = bpy.data.meshes.new("ring"); vs, fs = [], []
    for i in range(n):
        a = i / n * math.tau
        for j in range(m):
            b = j / m * math.tau; q = r + math.cos(b) * t
            vs.append((math.cos(a) * q, math.sin(a) * q, math.sin(b) * t * flat))
            fs.append((i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m))
    me.from_pydata(vs, [], fs); 
    ob = add(group, me, material, Matrix.Translation((x, y, z)) @ AX[axis])
    for p in me.polygons: p.use_smooth = True
    return ob

def tube(group, material, points, r, res=8, detail=12):
    cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = res // 2; cu.resolution_u = detail; cu.use_fill_caps = True
    s = cu.splines.new("BEZIER"); s.bezier_points.add(len(points) - 1)
    for p, c in zip(s.bezier_points, points):
        p.co = c; p.handle_left_type = p.handle_right_type = "AUTO"
    tmp = bpy.data.objects.new("t", cu); scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
    ob = add(group, me, material)
    for p in me.polygons: p.use_smooth = True
    return ob

FRONT = Matrix.Rotation(math.pi / 2, 4, "X")          # reads from -Y
def text(group, material, body, x, y, z, size, face=FRONT, depth=.003, align="CENTER", res=4):
    cu = bpy.data.curves.new("text", "FONT"); cu.body = body; cu.font = FONT; cu.size = size; cu.extrude = depth; cu.align_x = align; cu.align_y = "CENTER"; cu.resolution_u = res
    tmp = bpy.data.objects.new("t", cu); scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
    return add(group, me, material, Matrix.Translation((x, y, z)) @ face)

def plate(group, material, outline, holes, thickness, matrix, bevel=.006):
    """Flat panel with round-cornered outline and holes cut through it."""
    cu = bpy.data.curves.new("plate", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = thickness / 2; cu.bevel_depth = bevel; cu.bevel_resolution = 1; cu.offset = -bevel
    for loop in [outline, *holes]:
        s = cu.splines.new("POLY"); s.points.add(len(loop) - 1); s.use_cyclic_u = True
        for p, (u, v) in zip(s.points, loop): p.co = (u, v, 0, 1)
    tmp = bpy.data.objects.new("t", cu); scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
    return finish(add(group, me, material, matrix))

def rrect(cx, cy, w, h, r, n=8):
    return [(cx + sx * (w / 2 - r) + r * math.cos(a), cy + sy * (h / 2 - r) + r * math.sin(a))
            for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]) for a in [k * math.pi / 2 + i / n * math.pi / 2 for i in range(n + 1)]]
circle = lambda cx, cy, r, n=72: [(cx + r * math.cos(i / n * math.tau), cy + r * math.sin(i / n * math.tau)) for i in range(n)]
