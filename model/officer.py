"""Renders the module that holds one officer on the website, switched off and on.

    python officer.py [output folder]
The picture shows 5.2 x 6 units. The screen sits at x -1.65 to 1.65 and z -1.75 to 2.15; styles.css uses the same numbers.
"""
from kit import *
from light import area
from PIL import Image

W, H = 5.2, 6.0
FACE = "officer"
# Circuit board with gold contacts, plugged in on both sides
box(FACE, "black", 0, 0, 0, 4.25, .12, 5.0, .03, 3)
for i in range(13):
    z = -2.1 + i * .35
    for s in (-1, 1):
        box(FACE, "gold", s * 2.2, -.03, z, .34, .06, .17, .014, 3); box(FACE, "gold", s * 2.24, -.075, z, .2, .05, .1, .02, 3)
        box(FACE, "chip", s * 2.02, -.09, z + .175, .09, .06, .07, .01)
# Brushed metal body
box(FACE, "gunmetal", 0, -.24, 0, 3.92, .42, 4.9, .07, 6)
for z in (-1.86, 2.36): box(FACE, "ink", 0, -.449, z, 3.56, .006, .012, 0)      # machined lines
box(FACE, "alu", 0, -.45, .2, 3.37, .05, 3.97, .02, 3)
box(FACE, "slate", 0, -.465, .2, 3.32, .06, 3.92, .015, 3)
for x in (-1.78, 1.78):
    for z in (-2.27, 2.27):
        cyl(FACE, "alu", x, -.455, z, .085, .04, "y", .012)
        cyl(FACE, "ink", x, -.478, z, .042, .02, "y", .002, 6)
# Lower edge: status light and the details key
box("glow", "glow_gold", -1.3, -.455, -2.1, .42, .03, .07, .012, 3)
box(FACE, "alu", .98, -.455, -2.1, 1.3, .03, .46, .012, 3)
box(FACE, "slate", .98, -.475, -2.1, 1.24, .05, .4, .02, 3)

mat("slate").node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.0035, .006, .032, 1); mat("slate").node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .4      # switched-off screen: deep navy glass
nt = mat("gunmetal").node_tree; b = nt.nodes["Principled BSDF"]; tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (3, 3, 260)
nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Detail"].default_value = 4; bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .16; bp.inputs["Distance"].default_value = .02; mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = .3; mr.inputs["To Max"].default_value = .55
nt.links.new(tc.outputs["Object"], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs["Vector"]); nt.links.new(nz.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], b.inputs["Normal"]); nt.links.new(nz.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], b.inputs["Roughness"])

ground = box("ground", "white", 0, .09, 0, 30, .02, 30, 0); ground.is_shadow_catcher = True
c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = H
cam = bpy.data.objects.new("c", c); scene.collection.objects.link(cam); scene.camera = cam
cam.location = (0, -10, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
r = scene.render; r.engine = "CYCLES"; r.film_transparent = True; r.resolution_x, r.resolution_y = 832, 960
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"
scene.cycles.device = "CPU"; scene.cycles.samples = 64; scene.cycles.max_bounces = 4; scene.cycles.use_denoising = True
scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"; scene.view_settings.exposure = .6
w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; w.cycles.sampling_method = "NONE"
back = w.node_tree.nodes["Background"]                     # metal reflects the same classroom
wt = w.node_tree; tc = wt.nodes.new("ShaderNodeTexCoord"); mp = wt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (.35, 0, 2.2); e = wt.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "model", "room.webp")); e.image.colorspace_settings.name = "Non-Color"
sq = wt.nodes.new("ShaderNodeMix"); sq.data_type = "RGBA"; sq.blend_type = "MULTIPLY"; sq.inputs[0].default_value = 1; wt.links.new(tc.outputs["Generated"], mp.inputs[0]); wt.links.new(mp.outputs[0], e.inputs[0]); wt.links.new(e.outputs[0], sq.inputs[6]); wt.links.new(e.outputs[0], sq.inputs[7]); wt.links.new(sq.outputs[2], back.inputs[0])
lamps = [area(scene, "key", (-2.6, -4.2, 4.6), (.2, 0, .3), 2.2, 420, (1, 1, 1)), area(scene, "top", (0, -3, 6), (0, 0, 1), 5, 160, (1, .96, .9), 1), area(scene, "rim", (6, -3, -2), (0, 0, 0), 3, 160, (.9, .94, 1))]
power = [l.data.energy for l in lamps]
light = mat("glow_gold").node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
pins = mat("gold").node_tree.nodes["Principled BSDF"]
for state, room, world, glow in (("off", .62, 6, 0), ("on", 1.05, 10, 9)):
    for l, p in zip(lamps, power): l.data.energy = p * room
    back.inputs[1].default_value = world; light.default_value = glow
    path = os.path.join(OUT, f"officer-{state}.png"); r.filepath = path
    bpy.ops.render.render(write_still=True)
    folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "model"); os.makedirs(folder, exist_ok=True)
    im = np.asarray(Image.open(path), np.float32) / 255; h, w = im.shape[:2]                     # the shadow ends before the picture does
    away = lambda n, room: np.clip(np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / room - .06, 0, 1)
    fade = away(h, 74)[:, None] * away(w, 33)[None]; fade = fade * fade * (3 - 2 * fade); im = im.copy(); im[..., 3] = np.clip((im[..., 3] - .05) / .95, 0, 1) * fade
    Image.fromarray((im * 255 + .5).astype(np.uint8)).save(os.path.join(folder, f"officer-{state}.webp"), quality=90, method=6)
