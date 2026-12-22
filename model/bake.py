"""Bakes soft light into textures: a morning set, a night set and one with only the computer's own glow."""
import math, os, time
import bpy, bmesh
from mathutils.bvhtree import BVHTree
import numpy as np

SIZES = {"case": 3072, "board": 3072, "desk": 1024, "table": 1024, "set": 2048}
RANGE = {"off": 1.6, "on": 3.0, "night": 2.0}          # brightest value stored; the page multiplies it back

HOLES = {}
def strip(ob):
    """Removes faces buried inside other parts, so the light map is spent on what can be seen."""
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); tree = BVHTree.FromBMesh(bm); rays = []
    for i in range(24):
        z = (i + .5) / 24; a = i * 2.399963; q = math.sqrt(1 - z * z); rays.append((math.cos(a) * q, math.sin(a) * q, z))
    def hidden(f):
        n = f.normal; c = f.calc_center_median()
        if n.length < .5: return False
        u = n.orthogonal().normalized(); v = n.cross(u)
        for p in [c] + [c.lerp(w.co, .92) for w in f.verts] + [c.lerp(w.co, .5) for w in f.verts]:
            for x, y, z in rays:
                d = u * x + v * y + n * z; hit = tree.ray_cast(p + n * .0008, d)
                if hit[0] is None or (hit[1].dot(d) < 0 and hit[3] > .012): return False
        return True
    gone = [f for f in bm.faces if hidden(f)]; lost = set(gone)
    HOLES[ob.name] = [([v.co.copy() for v in f.verts], f.material_index) for f in gone if sum(any(g not in lost for g in e.link_faces) for e in f.edges) > 1]       # slivers inside a visible surface
    total = len(bm.faces); bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(me); bm.free()
    print("stripped", ob.name, len(gone), "of", total, flush=True)

def mend(ob):
    """Puts the slivers back after unwrapping. They borrow the light of the face beside them."""
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv["light"]; key = lambda p: tuple(round(c, 5) for c in p); near = {}
    for v in bm.verts: near.setdefault(key(v.co), []).append(v)
    n = 0
    for pts, m in HOLES[ob.name]:
        best = None                                          # the edge that still exists, with the face on its other side
        for i, p in enumerate(pts):
            for a in near.get(key(p), []):
                for b in near.get(key(pts[(i + 1) % len(pts)]), []):
                    e = bm.edges.get((a, b))
                    if e and len(e.link_faces) == 1 and e.link_faces[0].material_index == m: best = e.link_faces[0]
        if not best: continue
        light = sum((l[uv].uv for l in best.loops), 0 * best.loops[0][uv].uv) / len(best.loops)
        f = bm.faces.new([bm.verts.new(p) for p in pts]); f.material_index = m; f.smooth = True; n += 1
        for l in f.loops: l[uv].uv = light
    bm.to_mesh(me); bm.free(); print("mended", ob.name, n, flush=True)

def spread(px, known, steps=20):
    """Fills the gaps between islands with their neighbours' light, so nothing dark leaks over an edge."""
    px = px.copy(); known = known.copy()
    for _ in range(steps):
        total = np.zeros_like(px); count = np.zeros(known.shape, np.float32)
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k = np.roll(known, way, axis); total += np.roll(px, way, axis) * k[..., None]; count += k
        new = ~known & (count > 0); px[new] = total[new] / count[new][:, None]; known |= new
    px[~known] = px[known].mean(0)
    return px

def unwrap(ob, size):
    me = ob.data; me.uv_layers.new(name="light"); me.uv_layers.active = me.uv_layers["light"]
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0, area_weight=.3)
    bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(margin=5 / size, margin_method="FRACTION", rotate=True, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")

def denoise(image):
    """Shows the baked image to a flat camera and lets Cycles clean the noise."""
    w, h = image.size; sc = bpy.data.scenes.new("denoise"); r = sc.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = w, h; r.filter_size = .01
    c = sc.cycles; c.samples = 1; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB"; c.pixel_filter_type = "BOX"; c.use_adaptive_sampling = False
    cam = bpy.data.objects.new("dc", bpy.data.cameras.new("dc")); cam.data.type = "ORTHO"; cam.data.ortho_scale = 1; cam.location.z = 1; sc.collection.objects.link(cam); sc.camera = cam
    me = bpy.data.meshes.new("dp"); me.from_pydata([(-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
    for l, p in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]): l.uv = p
    m = bpy.data.materials.new("dm"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); t = nt.nodes.new("ShaderNodeTexImage"); t.image = image; t.interpolation = "Closest"
    e = nt.nodes.new("ShaderNodeEmission"); o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); me.materials.append(m)
    sc.collection.objects.link(bpy.data.objects.new("dp", me)); sc.view_settings.view_transform = "Raw"
    f = r.image_settings; f.file_format = "OPEN_EXR"; f.color_mode = "RGB"; f.color_depth = "32"; r.use_compositing = False
    path = os.path.join(bpy.app.tempdir, "dn.exr"); r.filepath = path; bpy.ops.render.render(write_still=True, scene=sc.name)
    im = bpy.data.images.load(path); px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im); bpy.data.scenes.remove(sc)
    return px.reshape(h, w, 4)[::-1, :, :3]

def bake(scene, obs, out, light, mats, GLOW):
    from PIL import Image
    t0 = time.time(); names = os.environ.get("BAKE", ",".join(SIZES)).split(","); k = float(os.environ.get("SCALE", 1))
    for n in ("case", "board", "desk"): strip(obs[n])
    for n in SIZES: unwrap(obs[n], SIZES[n]); print("unwrapped", n, round(time.time() - t0), flush=True)
    for n in ("case", "board", "desk"): mend(obs[n])
    if "export" in names or len(names) == len(SIZES): export(obs, out)
    c = scene.cycles; c.samples = int(os.environ.get("SAMPLES", 96)); c.use_denoising = False; c.use_adaptive_sampling = True; c.adaptive_threshold = float(os.environ.get("NOISE", .03))
    b = scene.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 1; b.margin_type = "EXTEND"
    for m in mats.values(): m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0     # so metal parts store their shading too
    for state in os.environ.get("STATES", "off,on,night").split(","):
        light(state)
        for n, p in GLOW.items(): mats[n].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = p if state == "on" else 0
        for n in names:
            if n not in SIZES: continue
            size = int(SIZES[n] * k); ob = obs[n]; im = bpy.data.images.new(f"{n}-{state}", size, size, float_buffer=True, alpha=True); im.colorspace_settings.name = "Non-Color"
            for m in ob.data.materials:
                nt = m.node_tree; node = nt.nodes.get("bake") or nt.nodes.new("ShaderNodeTexImage"); node.name = "bake"; node.image = im; nt.nodes.active = node
            ob.data.uv_layers.active = ob.data.uv_layers["light"]
            bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
            im.pixels.foreach_set(np.zeros(size * size * 4, np.float32)); bpy.ops.object.bake(type="DIFFUSE")
            raw = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(raw); raw = raw.reshape(size, size, 4); known = raw[..., 3] > .5; raw[..., :3] = spread(raw[..., :3], known); raw[..., 3] = 1; im.pixels.foreach_set(raw.ravel()); im.update()
            px = denoise(im)
            print("baked", n, state, "p50 %.2f p99 %.2f max %.2f" % (*np.percentile(px, (50, 99)), px.max()), round(time.time() - t0), flush=True)
            v = np.sqrt(np.clip(px / RANGE[state], 0, 1)); Image.fromarray((v * 255 + .5).astype(np.uint8)).save(os.path.join(out, f"{n}-{state}.png"))
            for m in ob.data.materials: m.node_tree.nodes["bake"].image = None

def export(obs, out):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs.values(): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, "computer.glb"), use_selection=True, export_image_format="NONE", export_yup=True, export_animations=False, export_apply=False)
