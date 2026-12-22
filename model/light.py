"""Lights the set, renders previews, bakes light maps and exports the model."""
import math, os, time
import bpy
import numpy as np
from mathutils import Matrix, Vector

def area(scene, name, loc, target, size, power, colour=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new(name, "AREA"); l.energy = power; l.size = size; l.color = colour
    if size_y: l.shape = "RECTANGLE"; l.size_y = size_y
    o = bpy.data.objects.new(name, l); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); scene.collection.objects.link(o)
    return o

def setup(scene):
    scene.render.engine = "CYCLES"; c = scene.cycles; c.device = "CPU"; c.max_bounces = 5; c.diffuse_bounces = 4; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False
    w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True
    def sun(name, energy, angle, colour, way):
        l = bpy.data.lights.new(name, "SUN"); l.energy = energy; l.angle = angle; l.color = colour
        o = bpy.data.objects.new(name, l); o.rotation_euler = Vector(way).to_track_quat("-Z", "Y").to_euler(); scene.collection.objects.link(o); return o
    lamps = {
        "off": [sun("sun", 3.3, .03, (1, .985, .955), (1, .5, -.45)),                     # morning: low sun through the windows on the left
            area(scene, "windows", (-17, -4, 8), (0, 0, 2), 12, 1200, (.9, .95, 1)),
            area(scene, "window", (10.3, 11, 8), (9, 0, 4), 9, 1100, (.9, .95, 1), 13),
            area(scene, "ceiling", (0, -4, 18), (0, 0, 0), 9, 170, (.96, .98, 1)),
            area(scene, "inside", (4, -9, 5), (2.4, .4, 3), 4, 80)],
        "night": [sun("moon", .75, .03, (.56, .71, 1), (-.4, -1, -.62)),              # night: the moon through the window beside the chalkboard, and a faint sky
            area(scene, "window", (10.3, 11, 8), (9, 0, 4), 9, 130, (.5, .66, 1), 13),
            area(scene, "sky", (-17, -4, 8), (0, 0, 2), 12, 170, (.5, .66, 1)),
            area(scene, "faint", (4, -10, 9), (1, 0, 3), 9, 34, (.55, .69, 1))],
    }
    # The table lamp: its dome glows (see light()), one light falls out of the opening below, one reaches the wall behind it.
    warm = (1, .53, .2); lamps["night"].append(area(scene, "lamp down", (6.06, 1.05, 2.82), (5.5, 0, 0), .55, 190, warm))
    p = bpy.data.lights.new("lamp back", "POINT"); p.energy = 330; p.color = warm; p.shadow_soft_size = 1; o = bpy.data.objects.new("lamp back", p); o.location = (7.2, 4.6, 4.4); scene.collection.objects.link(o); lamps["night"].append(o)
    for l in sum(lamps.values(), []): l.visible_camera = l.name == "ceiling"; l.visible_glossy = not l.name.startswith("lamp")
    return lamps

SKY = {"off": ((.92, .96, 1, 1), .16), "night": ((.3, .47, 1, 1), .02), "on": ((0, 0, 0, 1), 0)}
def light(scene, lamps, state):
    """Morning ("off"), night, or only the computer's own glow ("on")."""
    for k, group in lamps.items():
        for l in group: l.hide_render = k != state
    b = scene.world.node_tree.nodes["Background"]; b.inputs[0].default_value, b.inputs[1].default_value = SKY[state]
    nt = bpy.data.materials["glow_lamp"].node_tree; lamp = nt.nodes.get("lamp")         # the dome lights the room more than it shines into the eye
    if not lamp:
        lamp = nt.nodes.new("ShaderNodeMapRange"); lamp.name = "lamp"; way = nt.nodes.new("ShaderNodeLightPath"); nt.links.new(way.outputs["Is Camera Ray"], lamp.inputs[0]); nt.links.new(lamp.outputs[0], nt.nodes["Principled BSDF"].inputs["Emission Strength"])
    lamp.inputs["To Min"].default_value, lamp.inputs["To Max"].default_value = (9, 1.9) if state == "night" else (0, 0)

def pane(mats, colour=(.72, .85, 1, 1), strength=2.5):
    """Window panes: a flat sky for the camera, not there at all for the light that comes through."""
    nt = mats["sky"].node_tree; n = nt.nodes.get("pane")
    if not n:
        n = nt.nodes.new("ShaderNodeEmission"); n.name = "pane"; t = nt.nodes.new("ShaderNodeBsdfTransparent"); way = nt.nodes.new("ShaderNodeLightPath"); mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(way.outputs["Is Camera Ray"], mix.inputs[0]); nt.links.new(t.outputs[0], mix.inputs[1]); nt.links.new(n.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs[0])
    n.inputs[0].default_value, n.inputs[1].default_value = colour, strength

def dress(mats):
    """Puts the grain and the chalk on the preview, the way the page's shaders do."""
    folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "model")
    for name, file, scale, move, amount in (("wood", "wood", (.1, .16, .16), (0, 0, 0), 1), ("oak", "wood", (.1, .16, .16), (.3, .3, 0), 1), ("slate", "chalk", (1 / 18.2, 1 / 12, 1), (14 / 18.2, -2 / 12, 0), 0)):
        nt = mats[name].node_tree; b = nt.nodes["Principled BSDF"]; g = nt.nodes.new("ShaderNodeNewGeometry"); m = nt.nodes.new("ShaderNodeMapping"); m.inputs["Scale"].default_value = scale; m.inputs["Location"].default_value = move
        if name == "slate":                                             # the wall stands upright: use height as the second axis
            a, c = nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeCombineXYZ"); nt.links.new(g.outputs["Position"], a.inputs[0]); nt.links.new(a.outputs[0], c.inputs[0]); nt.links.new(a.outputs[2], c.inputs[1]); nt.links.new(c.outputs[0], m.inputs[0])
        else: nt.links.new(g.outputs["Position"], m.inputs[0])
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(folder, file + ".webp"), check_existing=True); t.image.colorspace_settings.name = "Non-Color"; nt.links.new(m.outputs[0], t.inputs[0])
        x = nt.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY" if amount else "MIX"; base = tuple(b.inputs["Base Color"].default_value); x.inputs[6].default_value = base; x.inputs[0].default_value = 1
        if amount: nt.links.new(t.outputs[0], x.inputs[7])
        else: x.inputs[7].default_value = (.88, .9, .95, 1); nt.links.new(t.outputs[0], x.inputs[0])
        nt.links.new(x.outputs[2], b.inputs["Base Color"])
    for name in ("black", "gunmetal", "alu", "smoke", "keycap", "wall", "paper", "white"):   # nothing real is equally smooth everywhere
        nt = mats[name].node_tree; b = nt.nodes["Principled BSDF"]; g = nt.nodes.new("ShaderNodeNewGeometry"); n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 3; n.inputs["Detail"].default_value = 8; r = nt.nodes.new("ShaderNodeMapRange"); v = b.inputs["Roughness"].default_value; r.inputs["To Min"].default_value = v - .16; r.inputs["To Max"].default_value = min(1, v + .16)
        nt.links.new(g.outputs["Position"], n.inputs["Vector"]); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Roughness"])

def run(scene, obs, tower, out, draft, mat, mats):
    from pcb import paint
    lamps = setup(scene); light(scene, lamps, "off"); night = bool(os.environ.get("NIGHT")); pane(mats)
    GLOW = {n: mats[n].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value for n in mats if (n.startswith("glow") or n == "screen") and n != "glow_lamp"}
    # Board artwork is projected straight onto the circuit boards.
    inv = tower.inverted(); ob = obs["board"]; me = ob.data; uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        n = inv.to_3x3() @ p.normal
        for li in p.loop_indices:
            v = inv @ me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((v.x + 2) / 2.5, (v.z - 1.5) / 3.1) if abs(n.y) >= abs(n.z) else ((v.x + 2.1) / 3.1, (v.y + .8) / 3.1)
    paint(out)
    m = mats["board"]; nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(out, "pcb.png")); u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "UVMap"
    nt.links.new(u.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])

    if draft or "--reflections" in __import__("sys").argv: dress(mats)
    if draft:
        if night: light(scene, lamps, "night"); pane(mats, (.12, .24, .75, 1), .4)
        c = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", c); scene.collection.objects.link(cam); scene.camera = cam
        r = scene.render; r.resolution_x, r.resolution_y = 900, 560; scene.cycles.samples = 20; r.threads_mode = "FIXED"; r.threads = int(os.environ.get("THREADS", 2)); scene.cycles.use_denoising = True; scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"
        W = lambda *p: tower @ Vector(p)
        shots = {"eye": (W(0, -11, 3.1), W(0, 0, 2.7), 32), "eyel": (W(-7, -8.5, 3.2), W(-.2, 0, 2.7), 32), "eyer": (W(6.5, -8.5, 3.2), W(0, 0, 2.7), 32), "above": (W(-1, -7, 10), W(0, 0, 2.8), 32), "rear": (W(-8, 1.5, 4), W(-1.5, 0, 2.6), 36), "edge": (W(-1.6, -4.5, 2.4), W(-1.9, -.5, 2.6), 34), "gpu": (W(-.4, -4.5, 2.2), W(-.6, 0, 2.2), 34), "under": (W(-.4, -3.5, 1.5), W(-.6, 0, 2.2), 40),
                 "desk": ((-2.8, -21, 7), (-.75, 0, 3.6), 48), "corner": (W(-2.8, -4.5, 8), W(1.9, 0, 5), 60), "phone": ((-1.1, -27, 7.6), (.6, 0, 3.4), 34), "side": ((8.2, -24, 7.6), (.9, 0, 3.4), 40), "tower": (W(.1, -9, 4), W(0, 0, 2.8), 38), "cpu": (W(-1.5, -4.2, 4.6), W(-.7, .4, 3.5), 38), "ram": (W(1.5, -2.6, 4.4), W(.05, .3, 3.6), 40),
                 "net": (W(-1.0, -1.5, 4.0), W(-1.35, .2, 2.86), 45), "ssd": (W(-.7, -2.1, 1.65), W(-1.1, .5, 1.8), 40), "ports": (W(1.1, -2.6, 6.9), W(1.98, -.3, 5.25), 38)}
        pick = os.environ.get("SHOTS", ",".join(shots)).split(",")
        for k in pick:
            p, a, fov = shots[k]; cam.location = p; cam.rotation_euler = (Vector(a) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); c.angle = math.radians(fov)
            r.filepath = os.path.join(out, f"{'night' if night else 'shot'}-{k}.png"); t0 = time.time(); bpy.ops.render.render(write_still=True); print("SHOT", k, round(time.time() - t0), "s", flush=True)
        return
    if "--reflections" in __import__("sys").argv:       # the room as seen from the computer, for metal and glass
        import numpy as np
        from PIL import Image
        for n, o in obs.items(): o.hide_render = n not in ("set", "table")
        for pts in (((-22, -30, 20), (22, -30, 20), (22, 9, 20), (-22, 9, 20)), ((-22, -30, -7.4), (22, -30, -7.4), (22, -30, 20), (-22, -30, 20))):      # ceiling and rear wall, seen but not in the way of the light
            me = bpy.data.meshes.new("shell"); me.from_pydata(pts, [], [(0, 1, 2, 3)]); me.materials.append(mats["wall"]); o = bpy.data.objects.new("shell", me); o.visible_diffuse = o.visible_glossy = o.visible_shadow = False; scene.collection.objects.link(o)
        c = bpy.data.cameras.new("c"); c.type = "PANO"; c.panorama_type = "EQUIRECTANGULAR"; cam = bpy.data.objects.new("c", c); scene.collection.objects.link(cam); scene.camera = cam
        cam.location = (.6, -1.2, 3); cam.rotation_euler = (math.pi / 2, 0, 0); r = scene.render; r.resolution_x, r.resolution_y = 1024, 512; scene.cycles.samples = 48; scene.cycles.use_denoising = True
        f = r.image_settings; f.file_format = "OPEN_EXR"; f.color_mode = "RGB"; f.color_depth = "32"
        for state, name, top, seen in (("off", "room", 8, ((.72, .85, 1, 1), 4.5)), ("night", "room-night", 2, ((.12, .24, .75, 1), .5))):
            light(scene, lamps, state); pane(mats, *seen)
            for o in scene.objects:
                if o.name.startswith("shell"): o.visible_shadow = state == "night"
            r.filepath = os.path.join(out, name + ".exr"); bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(r.filepath); px = np.empty(1024 * 512 * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(512, 1024, 4)[::-1, :, :3]
            Image.fromarray((np.sqrt(np.clip(px / top, 0, 1)) * 255 + .5).astype(np.uint8)).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "model", name + ".webp"), quality=90); print("ROOM", name, px.mean(), flush=True)
        return
    from bake import bake
    bake(scene, obs, out, lambda state: light(scene, lamps, state), mats, GLOW)
