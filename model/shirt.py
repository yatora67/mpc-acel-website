"""A blank T-shirt, closed loosely around a body and left to hang on it, for the showroom (showroom.py).

Units are metres. Rows run around the shirt and columns along it, so its edges are the lines of the wire picture.
There is no print on it: an official design belongs to the organization.
"""
import math
import bpy, bmesh
from mathutils import Vector

scene = bpy.context.scene
HEM, UNDER, TIP = 0.0, .43, .66              # heights of the hem, the armpit and the shoulder tip
HALF, NECK = .265, .098                      # half the width of the body and of the neck opening
COLS, BODY, ARM, SLEEVE = 40, 26, 15, 13     # squares across, up to the armpit, up the armhole, along the sleeve
REACH, DROP = .22, .15                     # how far the sleeve reaches out and hangs down


def panel(front):
    """Half of the shirt as a grid of named points: body columns, then both sleeves."""
    depth = .13 if front else .03
    def top(x):                              # shoulder slope outside, neckline inside
        a = abs(x); slope = TIP + .055 * (HALF - a) / (HALF - NECK)
        return slope if a >= NECK else TIP + .055 - depth * math.sqrt(max(0, 1 - (a / NECK) ** 2.4))
    side = -1 if front else 1
    ring = lambda u: .088 * math.sqrt(max(0, 1 - (2 * u - 1) ** 2))      # how far the sleeve stands off its middle
    def out(x, v):                           # how far the body stands off: v runs from the armpit (0) to the shoulder (1)
        a = abs(x) / HALF; neck = .085 * math.sqrt(max(0, 1 - (x / NECK) ** 2)) if v > 0 else 0
        return .178 * max(0, 1 - a ** 3) ** .5 * max(0, 1 - v ** 3.2) ** .5 + neck * v ** 3 + ring(v) * a ** 8 * (v > 0)
    # columns stand at equal steps around the body, not across it, with one at each corner of the neck
    fine = [-HALF + 2 * HALF * i / 4000 for i in range(4001)]; walk = [0]
    for a, b in zip(fine, fine[1:]): walk.append(walk[-1] + math.hypot(b - a, out(b, 0) - out(a, 0)))
    xs = [fine[min(range(0, 4001, 4), key=lambda k: abs(walk[k] - walk[-1] * i / COLS))] for i in range(COLS + 1)]; xs[0], xs[-1] = -HALF, HALF
    for want in (-NECK, NECK): xs[min(range(len(xs)), key=lambda i: abs(xs[i] - want))] = want
    points, faces = {}, []
    for i, x in enumerate(xs):
        for j in range(BODY + ARM + 1):
            z = HEM + (UNDER - HEM) * j / BODY if j <= BODY else UNDER + (top(x) - UNDER) * (j - BODY) / ARM
            points["b", i, j] = (x, side * out(x, max(0, j - BODY) / ARM), z)
    for i in range(COLS):
        for j in range(BODY + ARM): faces.append([("b", i, j), ("b", i + 1, j), ("b", i + 1, j + 1), ("b", i, j + 1)])
    for hand, edge in ((-1, 0), (1, COLS)):
        for j in range(ARM + 1):
            x0, y0, z0 = points["b", edge, BODY + j]
            u = j / ARM; cuff = (hand * (HALF + REACH - .065 * (1 - u)), UNDER - .06 + (TIP - DROP - UNDER + .06) * u)
            for k in range(1, SLEEVE + 1):
                t = k / SLEEVE; points["s", hand, j, k] = (x0 + (cuff[0] - x0) * t, y0 * (1 - .12 * t), z0 + (cuff[1] - z0) * t)
        for j in range(ARM):
            for k in range(SLEEVE):
                at = lambda j, k: ("s", hand, j, k) if k else ("b", edge, BODY + j)
                q = [at(j, k), at(j, k + 1), at(j + 1, k + 1), at(j + 1, k)]; faces.append(q if hand > 0 else q[::-1])
    return points, faces


def body():
    """A plain torso with arm stubs. It only holds the cloth up and is never shown."""
    mb = bpy.data.metaballs.new("body"); ob = bpy.data.objects.new("body", mb); scene.collection.objects.link(ob); mb.resolution = .018
    def ball(x, y, z, r, sx=1, sy=1, sz=1):
        e = mb.elements.new(type="ELLIPSOID"); e.co = (x, y, z); e.radius = r; e.size_x, e.size_y, e.size_z = sx, sy, sz; e.stiffness = 4
    for z, w, d in ((-.12, .235, .15), (.0, .225, .145), (.12, .215, .14), (.24, .225, .148), (.36, .24, .155), (.47, .235, .15), (.56, .2, .125)): ball(0, 0, z, .2, w / .15, d / .15, .6)
    for s in (-1, 1):
        ball(s * .2, 0, .565, .12, .75, .62, .6)
    for z in (.65, .7, .75): ball(0, .005, z, .1, .66, .66, .6)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
    bm = bmesh.new(); bm.from_mesh(me)
    for s in (-1, 1):                                            # arms along the middle of the sleeves, a little longer than they are
        a, b = Vector((s * .12, 0, .585)), Vector((s * .56, 0, .415)); way = b - a
        turn = way.to_track_quat("Z", "Y").to_matrix().to_4x4(); turn.translation = (a + b) / 2
        bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=.066, radius2=.05, depth=way.length, matrix=turn)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    parts = bpy.data.objects.new("parts", me); scene.collection.objects.link(parts)
    skin = parts.modifiers.new("one", "REMESH"); skin.mode = "VOXEL"; skin.voxel_size = .011   # one closed skin: overlapping parts would push the cloth both ways
    soft = parts.modifiers.new("soft", "SMOOTH"); soft.factor = .5; soft.iterations = 6
    whole = bpy.data.meshes.new_from_object(parts.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(parts)
    out = bpy.data.objects.new("body", whole); scene.collection.objects.link(out); print("body", [round(v, 2) for v in out.dimensions])
    return out


def drape(frames=60):
    """Hangs the shirt on the body and returns it as a mesh object."""
    bm = bmesh.new(); made = {}
    for front in (True, False):
        points, faces = panel(front); name = {}
        for key, p in points.items():        # the halves share the points on their seams
            at = tuple(round(v, 5) for v in p); name[key] = made.get(at) or made.setdefault(at, bm.verts.new(p))
        for f in faces: bm.faces.new([name[n] for n in (f if front else f[::-1])])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("shirt"); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("shirt", me); scene.collection.objects.link(ob)
    torso = body(); torso.modifiers.new("hit", "COLLISION"); torso.collision.thickness_outer = .006; torso.collision.cloth_friction = 12
    cloth = ob.modifiers.new("cloth", "CLOTH"); s = cloth.settings
    s.quality = 10; s.mass = .22; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = .35
    s.shrink_min = -.015
    c = cloth.collision_settings; c.collision_quality = 4; c.distance_min = .006; c.use_self_collision = True; c.self_distance_min = .004
    cloth.point_cache.frame_start, cloth.point_cache.frame_end = 1, frames
    scene.frame_start, scene.frame_end = 1, frames; scene.gravity = (0, 0, -9.81)
    for n in range(1, frames + 1): scene.frame_set(n)
    done = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new(); bm.from_mesh(done)                          # iron out the jitter, keep the folds
    for _ in range(3): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for _ in range(6):                                           # hems and neckline: along themselves only
        rim = {v: [e.other_vert(v) for e in v.link_edges if e.is_boundary] for v in bm.verts if v.is_boundary}
        new = {v: v.co.lerp(sum((n.co for n in near), Vector()) / len(near), .5) for v, near in rim.items()}
        for v, co in new.items(): v.co = co
    for _ in range(2): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(done); bm.free()
    for o in (ob, torso): bpy.data.objects.remove(o)
    out = bpy.data.objects.new("shirt", done); scene.collection.objects.link(out)
    return out


if __name__ == "__main__":
    import sys, time
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
    t = time.time(); ob = drape(int(sys.argv[2]) if len(sys.argv) > 2 else 60); print("draped in %.0f s" % (time.time() - t), len(ob.data.vertices), "points", len(ob.data.edges), "edges")
    ob.modifiers.new("lines", "WIREFRAME").thickness = .0022
    m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Emission Color"].default_value = (.6, .72, 1, 1); b.inputs["Emission Strength"].default_value = 1.2; ob.data.materials.append(m)
    w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.004, .008, .03, 1)
    scene.render.engine = "CYCLES"; scene.cycles.samples = 12; scene.render.resolution_x, scene.render.resolution_y = 700, 700
    for name, p in (("front", (0, -2.6, .42)), ("side", (2.0, -1.7, .6))):
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name)); scene.collection.objects.link(c); c.location = p; c.data.lens = 85
        c.rotation_euler = (Vector((0, 0, .36)) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); scene.camera = c; scene.render.filepath = f"{sys.argv[1]}/shirt-{name}.png"; bpy.ops.render.render(write_still=True)
