"""A blank lanyard with a card holder, for the showroom: python lanyard.py [output folder] [--draft]

Units are metres. Its faces are squares, whose edges are the lines of the wire picture, like those of shirt.py.
There is no print on it: an official design belongs to the organization.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from glbfile import write

OUT = os.path.abspath(next((a for a in sys.argv[1:] if not a.startswith("--")), "out")); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bm = bmesh.new()

def sheet(at, across, along, closed=False):
    """A sheet of squares: at(u, v) gives the points, u across and v along, both from 0 to 1."""
    rows = [[bm.verts.new(at(i / across, j / along)) for i in range(across + 1)] for j in range(along + (0 if closed else 1))]
    for j in range(along):
        a, b = rows[j], rows[(j + 1) % len(rows)]
        for i in range(across): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))

# The strap: around the neck and down to the seam. It lies flat on the chest and turns over at the shoulders.
WIDE, LOW, HIGH = .041, .165, .61
def middle(t):
    a = t * math.tau; up = (1 - math.cos(a)) / 2
    return Vector((.152 * math.sin(a) * (.12 + .88 * up ** .55) + .004 * math.sin(a * 3), .075 * up ** 2.4 - .012 * math.sin(a) ** 2, LOW + (HIGH - LOW) * up ** .92))
def strap(u, v):
    p = middle(v); way = (middle(v + .004) - middle(v - .004)).normalized() if 0 < v < 1 else Vector((1, 0, .9 if v < .5 else -.9)).normalized(); up = (1 - math.cos(v * math.tau)) / 2
    out = Vector((p.x, .02, p.z - .42)).normalized(); face = (Vector((0, -1, 0)) * (1 - up ** 1.6) + out * up ** 1.6).normalized(); side = way.cross(face).normalized()
    return p + side * (u - .5) * WIDE
sheet(strap, 5, 116)
# Both ends run into a short sewn piece, held by a clamp
sheet(lambda u, v: Vector(((u - .5) * WIDE, -.004, LOW + .012 - .04 * v)), 5, 6)
def block(x, y, z, w, d, h, cuts):
    around = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]; path = []
    for (ax, ay), (bx, by) in zip(around, around[1:] + around[:1]):
        n = cuts if abs(bx - ax) > abs(by - ay) else 1; path += [(ax + (bx - ax) * i / n, ay + (by - ay) * i / n) for i in range(n)]
    n = len(path); rings = [[bm.verts.new((x + a, y + b, z - h / 2 + h * k / 3)) for a, b in path] for k in range(4)]
    for lo, hi in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
block(0, -.003, .128, .047, .012, .02, 6)
def tube(points, r, sides=8, closed=False):
    pts = [Vector(p) for p in points]; n = len(pts); rows = []
    for i, p in enumerate(pts):
        a, b = (pts[(i - 1) % n], pts[(i + 1) % n]) if closed else (pts[max(0, i - 1)], pts[min(n - 1, i + 1)]); way = (b - a).normalized(); u = way.cross(Vector((0, 1, 0))).normalized(); v = way.cross(u)
        rows.append([bm.verts.new(p + (u * math.cos(k * math.tau / sides) + v * math.sin(k * math.tau / sides)) * r) for k in range(sides)])
    for i in range(n if closed else n - 1):
        for k in range(sides): bm.faces.new((rows[i][k], rows[i][(k + 1) % sides], rows[(i + 1) % n][(k + 1) % sides], rows[(i + 1) % n][k]))
tube([(.0115 * math.cos(a * math.tau / 20), -.003, .112 + .0115 * math.sin(a * math.tau / 20)) for a in range(20)], .0024, 6, True)      # the ring under the clamp
tube([(0, -.003, .103), (0, -.003, .092)], .005, 8)                                                                                     # its swivel
hook = [(0, .092), (.008, .086), (.0105, .074), (.008, .062), (0, .057), (-.008, .062), (-.0105, .074), (-.008, .086)]; tube([(x, -.003, z) for x, z in hook], .0024, 6, True)
# The card holder hangs from the hook, turned a little
W, H, CZ = .104, .146, -.013
def card(depth, sign):
    def at(u, v):
        x, z = (u - .5) * W, (v - .5) * H; r = .004; ex, ez = max(0, abs(x) - (W / 2 - r)), max(0, abs(z) - (H / 2 - r)); k = math.hypot(ex, ez)
        if k > r: s = r / k; x = math.copysign(W / 2 - r + ex * s, x); z = math.copysign(H / 2 - r + ez * s, z)
        return Vector((x, depth, z + CZ))
    return at
turn = Matrix.Rotation(-.12, 4, "Z"); before = set(bm.verts); sheet(card(-.0065, 1), 10, 14); sheet(card(-.0005, 1), 10, 14)
for v in set(bm.verts) - before: v.co = turn @ v.co
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("lanyard"); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new("lanyard", me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.update()

p = np.array([v.co[:] for v in me.vertices]); k = 1.62 / (p[:, 2].max() - p[:, 2].min()); p -= (p.max(0) + p.min(0)) / 2; me.calc_loop_triangles()
write(f"{OUT}/lanyard.glb", {"lanyard": (p * k, {"normal": np.array([v.normal[:] for v in me.vertices])}, [(4, np.array([t.vertices[:] for t in me.loop_triangles]).ravel()), (1, np.array([e.vertices[:] for e in me.edges]).ravel())])})
if "--draft" in sys.argv:
    scene = bpy.context.scene; ob.modifiers.new("lines", "WIREFRAME").thickness = .0012; m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Emission Color"].default_value = (.6, .72, 1, 1); b.inputs["Emission Strength"].default_value = 1.2; me.materials.append(m)
    w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.004, .008, .03, 1); scene.render.engine = "CYCLES"; scene.cycles.samples = 12; scene.render.resolution_x, scene.render.resolution_y = 600, 900
    for name, at in (("front", (0, -2.4, .3)), ("side", (1.7, -1.6, .45))):
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name)); scene.collection.objects.link(c); c.location = at; c.data.lens = 95; c.rotation_euler = (Vector((0, 0, .28)) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); scene.camera = c; scene.render.filepath = f"{OUT}/lanyard-{name}.png"; bpy.ops.render.render(write_still=True)
