"""The exhibition room of the shop page: models it, bakes its light and exports it with the shirt.

Run from this folder with Blender's Python module, like computer.py:
    python showroom.py [output folder] [--draft]
Units are metres, the visitor walks in along +Y, and the display stands at the origin. src/lib/showroom.ts shows it.
"""
from kit import *
import json, struct, time
import shirt
from bake import denoise, spread, unwrap

HALF, HIGH, BACK, DOOR = 4.6, 4.5, 4.2, -15          # half the width, the height, the far wall and the entrance
SLOTS = (1.9, -1.1, -4.1, -7.1, -10.1, -13.1)        # light slots in the side walls
K = float(os.environ.get("SCALE", 1)); SIZE = {"room": int(2048 * K), "floor": int(1024 * K)}; RANGE = 3.0     # brightest value stored; the page multiplies it back

def paint(name, colour, rough, glow=0):
    FINISH[name] = (linear(colour), 0, rough, glow); return name
WALL, DEEP, STONE, FLOOR = paint("wall_blue", "#8c9fe0", .9), paint("deep_blue", "#17246b", .8), paint("stone", "#c9d6fb", .6), paint("floor_blue", "#3a4f9f", .5)
FINISH["light"] = ((.47, .61, 1), 0, .5, 7); FINISH["halo"] = ((.72, .82, 1), 0, .5, 7)

# Side walls: panels with a lit slot between them, standing a little above the floor on a line of light
for s in (-1, 1):
    x = s * (HALF + .1); edges = [BACK, *[y for c in SLOTS for y in (c + .07, c - .07)], DOOR]
    for a, b in zip(edges[::2], edges[1::2]): box("room", WALL, x, (a + b) / 2, HIGH / 2 + .05, .2, a - b, HIGH - .1, .012, 2)
    box("room", DEEP, s * (HALF + .3), (BACK + DOOR) / 2, HIGH / 2, .02, BACK - DOOR, HIGH, 0)
    for y in SLOTS: box("glow", "light", s * (HALF + .17), y, HIGH / 2, .02, .05, HIGH - .5, 0)
    box("glow", "light", s * (HALF + .06), (BACK + DOOR) / 2, .035, .03, BACK - DOOR, .03, 0)
# Far wall with a large panel that floats in front of its own light
box("room", WALL, 0, BACK + .1, HIGH / 2, 2 * HALF, .2, HIGH, 0)
box("room", DEEP, 0, BACK - .2, 2.2, 4.9, .08, 3.5, .015, 2)
for x, z, w, h in ((0, 3.86, 4.6, .03), (0, .54, 4.6, .03), (-2.36, 2.2, .03, 3.3), (2.36, 2.2, .03, 3.3)): box("glow", "light", x, BACK - .1, z, w, .03, h, 0)
# Ceiling with a round halo above the display
plate("room", WALL, [(-HALF, DOOR), (HALF, DOOR), (HALF, BACK), (-HALF, BACK)], [], .1, Matrix.Translation((0, 0, HIGH + .05)), 0)
ring("glow", "halo", 0, 0, HIGH - .28, 1.55, .028, "z", 72, 8); ring("room", STONE, 0, 0, HIGH - .235, 1.55, .05, "z", 72, 8)
for a in range(4): cyl("room", STONE, 1.55 * math.cos(a * math.pi / 2 + .8), 1.55 * math.sin(a * math.pi / 2 + .8), HIGH - .1, .008, .3, "z", 0, 10)
# The display: two round steps with light between them
cyl("room", STONE, 0, 0, .12, 1.5, .16, "z", .02, 96); cyl("room", STONE, 0, 0, .29, 1.18, .14, "z", .02, 96); cyl("room", DEEP, 0, 0, .02, 1.36, .05, "z", 0, 64)
ring("glow", "halo", 0, 0, .205, 1.2, .014, "z", 72, 6); ring("glow", "light", 0, 0, .035, 1.4, .016, "z", 72, 6)
plate("floor", FLOOR, [(-HALF - .3, DOOR), (HALF + .3, DOOR), (HALF + .3, BACK), (-HALF - .3, BACK)], [], .02, Matrix.Translation((0, 0, -.01)), 0)

def join(group):
    obs = GROUPS[group]; bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.context.view_layer.objects.active = o
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = ob.data.name = group; bpy.ops.object.transform_apply()
    return ob
bpy.context.view_layer.update()
OBS = {g: join(g) for g in ("room", "floor", "glow")}
w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
# A soft light on the display that no visitor sees, and a little from the entrance
for name, at, to, power, size in (("spot", (0, -1.2, 4.1), (0, 0, .4), 42, .9), ("entry", (0, -11, 4.2), (0, -6, 0), 26, 2.4)):
    d = bpy.data.lights.new(name, "AREA"); d.energy = power; d.size = size; d.color = (.66, .78, 1); o = bpy.data.objects.new(name, d); o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); scene.collection.objects.link(o)
r = scene.render; r.engine = "CYCLES"; scene.cycles.use_denoising = True; scene.view_settings.view_transform = "Standard"

if DRAFT:
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); scene.collection.objects.link(c); scene.camera = c; c.data.angle = math.radians(52)
    scene.cycles.samples = 20; r.resolution_x, r.resolution_y = 800, 500
    mat(FLOOR).node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .12
    for name, p, to in (("in", (0, -6.4, 1.75), (0, 0, 1.75)), ("door", (0, -14, 1.7), (0, 0, 1.9))):
        c.location = p; c.rotation_euler = (Vector(to) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); r.filepath = f"{OUT}/room-{name}.png"; bpy.ops.render.render(write_still=True)
    raise SystemExit

def seen(ob):
    """Drops the faces that point away from everywhere the camera goes: down the middle, from the entrance to the display."""
    bm = bmesh.new(); bm.from_mesh(ob.data); eyes = [Vector((x, y, z)) for x in (-.6, .6) for y in range(DOOR, 1) for z in (1.3, 2.5)]
    gone = [f for f in bm.faces if all(f.normal.dot(e - f.calc_center_median()) <= .001 for e in eyes)]; print("unseen", ob.name, len(gone), "of", len(bm.faces))
    bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(ob.data); bm.free()

def grab(ob):
    """A mesh as plain arrays, one point for every corner with its own light position."""
    me = ob.data; me.calc_loop_triangles(); n = len(me.loops); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); at = np.empty(n, np.int32); me.loops.foreach_get("vertex_index", at)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("loops", tri); uv = np.zeros((n, 2), np.float32)
    if me.uv_layers: me.uv_layers.active.data.foreach_get("uv", flat := np.empty(n * 2, np.float32)); uv = flat.reshape(n, 2)
    rows, back = np.unique(np.round(np.hstack([co.reshape(-1, 3)[at], uv]), 5), axis=0, return_inverse=True)
    return rows[:, :3], rows[:, 3:], back.reshape(-1)[tri]

def write(path, meshes):
    """A small glTF file. `meshes`: name -> (points, extra attributes, list of (mode, corners))."""
    blob = b""; views = []; access = []; nodes = []; out = []
    def store(a, kind, comp, norm=False, target=None, bounds=False):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4); views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, **({"target": target} if target else {}), **({"byteStride": a.strides[0]} if target == 34962 else {})}); blob += a.tobytes()
        access.append({"bufferView": len(views) - 1, "componentType": comp, "count": len(a), "type": kind, **({"normalized": True} if norm else {}), **({"min": a[:, :3].min(0).tolist(), "max": a[:, :3].max(0).tolist()} if bounds else {})}); return len(access) - 1
    for name, (p, extra, parts) in meshes.items():
        p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); mid = (p.max(0) + p.min(0)) / 2; half = float(np.abs(p - mid).max())    # Y up, like the web
        q = np.zeros((len(p), 4), np.int16); q[:, :3] = np.round((p - mid) / half * 32767); at = {"POSITION": store(q, "VEC3", 5122, True, 34962, True)}; access[-1]["min"], access[-1]["max"] = q[:, :3].min(0).tolist(), q[:, :3].max(0).tolist()
        if "uv" in extra: at["TEXCOORD_0"] = store(np.round(np.stack([extra["uv"][:, 0], 1 - extra["uv"][:, 1]], 1) * 65535).astype(np.uint16), "VEC2", 5123, True, 34962)
        if "normal" in extra:
            n = extra["normal"]; v = np.zeros((len(n), 4), np.int8); v[:, :3] = np.round(np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1) * 127); at["NORMAL"] = store(v, "VEC3", 5120, True, 34962)
        out.append({"name": name, "primitives": [{"attributes": at, "indices": store(i.astype(np.uint16 if len(p) < 65536 else np.uint32), "SCALAR", 5123 if len(p) < 65536 else 5125, target=34963), "mode": m} for m, i in parts]})
        nodes.append({"name": name, "mesh": len(out) - 1, "translation": mid.tolist(), "scale": [half] * 3})
    blob += b"\0" * (-len(blob) % 4)
    head = json.dumps({"asset": {"version": "2.0"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": out, "accessors": access, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    with open(path, "wb") as f: f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
    print("wrote", path, 28 + len(head) + len(blob))

def cloth():
    """The shirt, 1.5 m tall in this room: its surface and, in the same file, the lines of its weave."""
    ob = shirt.drape(); me = ob.data; k = 1.5 / max(v.co.z for v in me.vertices); n = len(me.vertices)
    p = np.array([v.co[:] for v in me.vertices]); p -= (p.max(0) + p.min(0)) / 2; nor = np.array([v.normal[:] for v in me.vertices])
    me.calc_loop_triangles(); tri = np.array([t.vertices[:] for t in me.loop_triangles]).ravel(); edge = np.array([e.vertices[:] for e in me.edges]).ravel(); bpy.data.objects.remove(ob)
    return p * k, {"normal": nor}, [(4, tri), (1, edge)]

if "--picture" in sys.argv:                          # the still for visitors without 3D, seen like src/lib/showroom.ts shows it
    from PIL import Image
    shirt.scene = scene; ob = shirt.drape(); ob.scale = [1.5 / .72] * 3; ob.rotation_euler.z = -.42; ob.location = (0, 0, 1.0); wire = ob.modifiers.new("wire", "WIREFRAME"); wire.thickness = .0016
    FINISH["weave"] = ((.62, .75, 1), 0, .4, 2.2); ob.data.materials.append(mat("weave")); mat(FLOOR).node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .16
    c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); scene.collection.objects.link(c); scene.camera = c; c.data.sensor_fit = "VERTICAL"; c.data.angle = math.radians(38)
    scene.cycles.samples = int(os.environ.get("SAMPLES", 96)); scene.frame_set(scene.frame_end); r.image_settings.file_format = "PNG"; scene.view_settings.exposure = -.35
    for name, (w, h), far, right, up in (("wide", (1600, 1000), 6.4, -.23, 0), ("tall", (780, 1500), 9.4, 0, -.19)):
        r.resolution_x, r.resolution_y = w, h; c.location = (0, -far, 1.54); c.rotation_euler = (Vector((0, 0, 1.42)) - c.location).to_track_quat("-Z", "Y").to_euler()
        c.data.shift_x, c.data.shift_y = right * w / h, up; r.filepath = f"{OUT}/picture-{name}.png"; bpy.ops.render.render(write_still=True)
    raise SystemExit

from PIL import Image
t0 = time.time(); cy = scene.cycles; cy.samples = int(os.environ.get("SAMPLES", 160)); cy.use_denoising = False; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02
b = r.bake; b.use_pass_direct = b.use_pass_indirect = b.use_pass_color = True; b.margin = 1; b.margin_type = "EXTEND"
for n, size in SIZE.items():
    ob = OBS[n]; seen(ob); unwrap(ob, size); im = bpy.data.images.new(n, size, size, float_buffer=True, alpha=True); im.colorspace_settings.name = "Non-Color"
    for m in ob.data.materials: node = m.node_tree.nodes.new("ShaderNodeTexImage"); node.image = im; m.node_tree.nodes.active = node
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    im.pixels.foreach_set(np.zeros(size * size * 4, np.float32)); bpy.ops.object.bake(type="DIFFUSE")
    raw = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(raw); raw = raw.reshape(size, size, 4); known = raw[..., 3] > .5
    raw[..., :3] = spread(raw[..., :3], known); raw[..., 3] = 1; im.pixels.foreach_set(raw.ravel()); px = denoise(im)
    print("baked", n, "p50 %.3f p99 %.2f max %.2f" % (*np.percentile(px, (50, 99)), px.max()), round(time.time() - t0), flush=True)
    parts = globals().setdefault("PARTS", {}); p, uv, tri = grab(ob); parts[n] = (p, {"uv": uv}, [(4, tri)])
    Image.fromarray((np.sqrt(np.clip(px / RANGE, 0, 1)) * 255 + .5).astype(np.uint8)).save(f"{OUT}/shop-{n}.png")
p, _, tri = grab(OBS["glow"]); PARTS["glow"] = (p, {}, [(4, tri)]); shirt.scene = scene; PARTS["shirt"] = cloth()
write(f"{OUT}/showroom.glb", PARTS)
