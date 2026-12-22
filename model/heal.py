"""Fills small black faces where two tubes touch, using the light of the faces around them.  python heal.py <folder with computer.glb and board-*.png>"""
import sys, pathlib, numpy as np, bpy
from PIL import Image, ImageDraw
D = pathlib.Path(sys.argv[1])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(D / "computer.glb"))
me = next(o for o in bpy.data.objects if o.name == "board").data; uv = me.uv_layers[-1].data
maps = {p: Image.open(p).convert("RGB") for p in sorted(D.glob("board-*.png"))}; n = next(iter(maps.values())).width
tubes = [f for f in me.polygons if f.area < .001 and me.materials[f.material_index].name.split(".")[0] == "rubber"]
key = lambda v: tuple(round(k, 4) for k in me.vertices[v].co); near = {}
for f in tubes:
    for v in f.vertices: near.setdefault(key(v), []).append(f.index)
corners = {f.index: [(uv[i].uv[0] * n, n - uv[i].uv[1] * n) for i in f.loop_indices] for f in tubes}
at = lambda im, f: np.array(im.getpixel(tuple(int(min(n - 1, max(0, c))) for c in np.mean(corners[f], 0))), float)
off = {f.index: at(maps[D / "board-off.png"], f.index).max() for f in tubes}; order = []
around = {f.index: {k for v in f.vertices for k in near[key(v)]} for f in tubes}
wide = {i: set().union(*(around[k] for k in r)) for i, r in around.items()}
left = {f.index: f for f in tubes if off[f.index] < max(8, .5 * np.percentile([off[k] for k in wide[f.index]], 70))}
for _ in range(8):                                            # from the lit rim towards the middle of each patch
    ring = [(i, near_) for i, f in left.items() if len(near_ := sorted({k for v in f.vertices for k in near[key(v)] if k not in left and off[k] > 25})) > 1]
    if not ring: break
    order.append(ring)
    for i, _n in ring: del left[i]; off[i] = 60
print("healed faces", sum(map(len, order)), "left dark", len(left))
for path, im in maps.items():
    light, draw = {f.index: at(im, f.index) for f in tubes}, ImageDraw.Draw(im)
    for ring in order:
        for i, around in ring: light[i] = np.median([light[k] for k in around], 0)
        for i, _n in ring: c = tuple(int(x) for x in light[i]); draw.polygon(corners[i], fill=c, outline=c)
    im.save(path)
