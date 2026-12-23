"""Decorations for holidays and school days, one small file for each. src/lib/holidays.ts says when they are up.

    python holidays.py out [christmas newyear ...]      then      python pack_holidays.py out

Same units as computer.py (1 = 10 cm, z up, table top at 0). Pieces called "room..." hang by the window and are out of focus,
"desk..." stand near the computer. Only blues and blue-tinted whites; "glow_lamp" is paper by day and warm light at night, like the desk lamp.
"""
from kit import *

FINISH["glow_bulb"] = (linear("#ffd9a8"), 0, .4, 3); FINISH["shadow"] = ((0, 0, 0), 0, 1, 0); FINISH["glass"] = (linear("#c9d3fb"), 0, .05, 0)
TOWER = Matrix.Translation((2.55, .25, 0)) @ Matrix.Rotation(-.34, 4, "Z")
tower = lambda x, y, z: tuple(TOWER @ Vector((x, y, z)))
at = lambda x, y, z, a=0, tilt=0, lean=0, s=1: Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Scale(s, 4)
WINDOW = (6.1, 14.6, 8.45)                             # left, right and depth of what hangs in front of the window

def mesh(group, material, points, faces, matrix=None, smooth=False, bevel=0):
    me = bpy.data.meshes.new("m"); me.from_pydata([tuple(p) for p in points], [], faces); ob = add(group, me, material, matrix)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    return finish(ob, bevel) if bevel else ob

def slab(group, material, outline, depth, matrix, bevel=.01):
    """A flat shape standing up (x and z), `depth` thick."""
    n = len(outline); p = [(x, y, z) for y in (-depth / 2, depth / 2) for x, z in outline]
    return mesh(group, material, p, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], matrix, bevel=bevel)

def lathe(group, material, profile, matrix, n=40, smooth=True):
    k = len(profile); p = [(r * math.cos(i / n * math.tau), r * math.sin(i / n * math.tau), z) for i in range(n) for r, z in profile]
    ob = mesh(group, material, p, [(i * k + j, (i + 1) % n * k + j, (i + 1) % n * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)], matrix, smooth)
    return finish(ob)

def ball(group, material, p, r, squash=1, n=2):
    me = bpy.data.meshes.new("b"); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=n, radius=r); bm.to_mesh(me); bm.free()
    ob = add(group, me, material, Matrix.Translation(p) @ Matrix.Diagonal((1, 1, squash, 1)))
    for q in me.polygons: q.use_smooth = True
    return ob

def shadow(x, y, w, d, a=0, z=.012):
    """A soft dark patch where something stands on the table. The page draws it round and blurred."""
    me = bpy.data.meshes.new("s"); me.from_pydata([(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(name="uv")
    for l, p in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = p
    add("deskshadow", me, "shadow", at(x, y, z, a))

def swag(a, b, drop, n=24):
    a, b = Vector(a), Vector(b); return [a.lerp(b, i / n) - Vector((0, 0, drop * (1 - (2 * i / n - 1) ** 2))) for i in range(n + 1)]
def along(points, count):
    long = [0]
    for p, q in zip(points, points[1:]): long.append(long[-1] + (Vector(q) - Vector(p)).length)
    out = []
    for i in range(count):
        want = long[-1] * (i + .5) / count; k = next(j for j in range(1, len(long)) if long[j] >= want); out.append(Vector(points[k - 1]).lerp(Vector(points[k]), (want - long[k - 1]) / (long[k] - long[k - 1])))
    return out
def cord(group, points, r=.012, material="navy"):
    pts = [Vector(p) for p in points]; ps = []; fs = []; n = 5
    for i, p in enumerate(pts):
        w = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); u = w.orthogonal().normalized(); v = w.cross(u); ps += [p + (u * math.cos(k * math.tau / n) + v * math.sin(k * math.tau / n)) * r for k in range(n)]
    for i in range(len(pts) - 1): fs += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    mesh(group, material, ps, fs, None, True)
def lights(place, points, count, r):
    cord(place, points, r * .28)
    for p in along(points, count): ball(f"{place}glow", "glow_bulb", p - Vector((0, 0, r * .9)), r, 1.25, 2 if place == "desk" else 1)

def star(n, big, small, turn=math.pi / 2): return [((big if i % 2 == 0 else small) * math.cos(turn + i * math.pi / n), (big if i % 2 == 0 else small) * math.sin(turn + i * math.pi / n)) for i in range(2 * n)]
def heart(s, n=22):
    out = []
    for i in range(n):
        t = i / n * math.tau; out.append((s * .0625 * 16 * math.sin(t) ** 3, s * .0625 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    return out

def parol(place, x, y, z, s, top):
    """The Filipino star lantern: a paper star in a hoop, with two tails."""
    m = at(x, y, z, 0, 0, 0, s); o = star(5, 1, .42); rim = [(a, 0, b) for a, b in o]
    for face, side in ((-.24, 1), (.24, -1)):
        for i in range(10):                             # every point is one light and one blue half
            mesh(f"{place}lantern" if i % 2 else place, "glow_lamp" if i % 2 else "blue", [(0, face, 0), rim[i], rim[(i + 1) % 10]], [(0, 1, 2)[::side]], m)
    ob = ring(place, "alu", 0, 0, 0, 1.06, .028, "y", 48, 6); ob.matrix_world = m @ ob.matrix_world
    for sx in (-.62, .62):
        for k in range(9): a = sx + (k - 4) * .035; mesh(place, "chalk" if k % 2 else "clay", [(a - .015, .02, -.82), (a + .015, .02, -.82), (a * 1.18 + .015, .02, -1.95 + .12 * abs(k - 4) / 4), (a * 1.18 - .015, .02, -1.95 + .12 * abs(k - 4) / 4)], [(0, 1, 2, 3)], m)
    cord(place, [(x, y, z + s * 1.06), (x, y, top)], .02 if place == "room" else .008)

def gift(x, y, w, d, h, a, paper, band):
    m = at(x, y, h / 2, a); ob = box("desk", paper, 0, 0, 0, w, d, h, .02, 3); ob.matrix_world = m
    for size in ((w * .16, d + .012, h + .012), (w + .012, d * .16, h + .012)): ob = box("desk", band, 0, 0, 0, *size, .012, 2); ob.matrix_world = m
    for s in (-1, 1):
        loop = [(s * .02, 0, 0), (s * .17, .02, .11), (s * .3, 0, .13), (s * .33, 0, .05), (s * .18, -.02, .01), (s * .02, 0, 0)]; tube("desk", band, [tuple(m @ Vector((a_, b_, h / 2 + c_))) for a_, b_, c_ in loop], .024, 4, 5)
    shadow(x, y, w * 1.9, d * 1.9, a)

def bunting(place, a, b, drop, count, size, papers):
    line = swag(a, b, drop); cord(place, line, size * .025)
    for i, p in enumerate(along(line, count)):
        s = size; mesh(place, papers[i % len(papers)], [p + Vector((-s * .42, 0, 0)), p + Vector((s * .42, 0, 0)), p + Vector((0, -.03, -s))], [(0, 1, 2)]); mesh(place, papers[i % len(papers)], [p + Vector((-s * .42, .01, 0)), p + Vector((0, -.02, -s)), p + Vector((s * .42, .01, 0))], [(0, 1, 2)])

def balloon(place, x, y, z, r, material, foot):
    lathe(place, material, [(0, -1.28), (.05, -1.24), (.03, -1.18), (.1, -1.12), (.42, -.86), (.78, -.46), (.97, 0), (.98, .22), (.86, .56), (.58, .84), (.3, .97), (0, 1.01)], at(x, y, z, 0, 0, 0, r), 28)
    cord(place, [(x, y, z - 1.26 * r), (x + (foot[0] - x) * .4 + .1, y + (foot[1] - y) * .4, z - 1.26 * r + (foot[2] - z + 1.26 * r) * .55), foot], .012 if place == "room" else .006, "paper")

MONITOR = [(-6.72, .06, 4.5), (-.78, .06, 4.5)]
EDGE = [tower(-2.2, -1.13, 5.24), tower(2.2, -1.13, 5.24)]

def christmas():
    a, b, y = WINDOW
    for i in range(9):                                  # a curtain of small lights in the window
        x = a + .3 + i * (b - a - .6) / 8; lights("room", [(x, y + .15, 14.3), (x + .08, y + .15, 10), (x, y + .15, 5.2 + 1.7 * ((i * 5) % 4) / 3)], 11, .085)
    for x, z, s in ((7.5, 9.0, 1.05), (10.6, 10.2, 1.3), (13.6, 8.6, 1.0)): parol("room", x, y - .3, z, s, 14.4)
    lights("desk", swag(*MONITOR, .16)[:13] + swag(*MONITOR, .16)[13:], 17, .042)
    parol("desk", -7.95, -.9, 1.33, .52, 2.36); cyl("desk", "alu", -7.95, -.62, 1.2, .022, 2.4, "z", .004, 14); tube("desk", "alu", [(-7.95, -.62, 2.38), (-7.95, -.76, 2.44), (-7.95, -.9, 2.36)], .018); cyl("desk", "navy", -7.95, -.62, .04, .32, .08, "z", .02, 40); shadow(-7.95, -.62, 1.3, 1.3)
    gift(3.55, -3.0, .95, .8, .62, .22, "navy", "chalk"); gift(4.62, -2.72, .72, .72, .9, -.3, "chalk", "blue"); gift(4.05, -3.62, .5, .42, .34, .5, "clay", "chalk")

def newyear():
    a, b, y = WINDOW
    for x, z, r, m in ((6.9, 10.6, .85, "navy"), (8.2, 11.6, .95, "chalk"), (7.7, 9.0, .75, "clay"), (12.9, 11.2, .95, "blue"), (14.0, 9.7, .85, "chalk"), (12.3, 9.3, .7, "navy")): balloon("room", x, y - .2, z, r, m, (7.4 if x < 10 else 13.2, y + .3, 1.6))
    lights("room", swag((a, y, 13.6), (b, y, 13.6), 1.7), 20, .1)
    hat = at(*tower(-1.2, -.2, 5.2), .2, 0, .06); lathe("desk", "navy", [(.52, 0), (.5, .02), (.02, 1.18), (0, 1.18)], hat)
    for k in range(3): ob = ring("desk", "chalk", 0, 0, .28 + k * .3, .435 - k * .128, .022, "z", 36, 6); ob.matrix_world = hat @ ob.matrix_world
    for k in range(12): t = k * 2.4; ball("desk", "paper", hat @ Vector((.045 * math.cos(t), .045 * math.sin(t), 1.18 + .035 * math.sin(k * 5))), .06, 1, 1)
    for x, y0, a0, m, c in ((3.6, -2.75, .35, "blue", "chalk"), (4.35, -3.35, -.42, "chalk", "navy")):      # torotot, the paper horn
        h = at(x, y0, .2, a0, 0, 1.45); lathe("desk", m, [(.035, -.95), (.04, -.7), (.075, -.3), (.17, .55), (.2, .56), (.16, .5), (.03, -.3)], h, 32); ob = ring("desk", c, 0, 0, .53, .185, .022, "z", 32, 6); ob.matrix_world = h @ ob.matrix_world
        lathe("desk", c, [(.05, -.99), (.05, -.72), (.0, -.72)], h, 20); shadow(x, y0, 2.1, .6, a0)
    for i in range(64):
        x, y0 = random.uniform(-8.2, 5.6), random.uniform(-4.0, -1.0)
        if -7.2 < x < -.4 and y0 > -3.55 or -.2 < x < 1.9 and y0 < -2.3: continue
        w = random.uniform(.05, .09); mesh("desk", random.choice(["blue", "chalk", "clay", "navy"]), [(-w, -w * .6, 0), (w, -w * .6, .01), (w, w * .6, .015), (-w, w * .6, .005)], [(0, 1, 2, 3)], at(x, y0, .012, random.uniform(0, 6)))

def valentines():
    a, b, y = WINDOW
    for i in range(8):
        x = a + .5 + i * (b - a - 1) / 7; low = 6.4 + 2.2 * ((i * 3) % 5) / 4; cord("room", [(x, y, 14.3), (x, y, low)], .018, "paper")
        for k, z in enumerate((low, low + 2.3, low + 4.5)): slab("roomlantern" if (i + k) % 3 == 0 else "room", "glow_lamp" if (i + k) % 3 == 0 else ("chalk", "clay", "blue")[(i + k) % 3], heart(.42 + .1 * ((i + k) % 2)), .12, at(x, y, z, .5 * math.sin(i * 2 + k)), .03)
    lights("desk", swag(*MONITOR, .14), 15, .04)
    jar = at(3.7, -2.85, 0); lathe("desk", "steel", [(.0, 1.13), (.3, 1.13), (.31, 1.1), (.31, .98), (.29, .97)], jar); lathe("deskglass", "glass", [(.0, .02), (.36, .02), (.4, .06), (.4, .82), (.34, .93), (.3, .98)], jar)
    for i in range(48): t = i * 2.4; q = .27 * math.sqrt((i % 9 + .5) / 9); slab("desk", ("chalk", "clay", "blue", "paper")[i % 4], heart(.085, 14), .035, at(3.7 + q * math.cos(t), -2.85 + q * math.sin(t), .1 + .013 * i, t, random.uniform(-1, 1), random.uniform(-.8, .8)), .008)
    shadow(3.7, -2.85, 1.3, 1.3)
    e = at(4.75, -3.15, .035, -.35, -math.pi / 2); slab("desk", "clay", [(-.62, -.42), (.62, -.42), (.62, .42), (-.62, .42)], .05, e, .012); slab("desk", "chalk", [(-.6, .41), (0, -.06), (.6, .41)], .014, e @ Matrix.Translation((0, -.032, 0)), .003); slab("desk", "blue", heart(.15), .05, e @ Matrix.Translation((0, -.05, -.04)), .012); shadow(4.75, -3.15, 1.7, 1.25, -.35)
    x, y0, z = tower(-.7, .6, 7.4); slab("desk", "blue", heart(.62, 34), .3, at(x, y0, z, -.25), .11); cord("desk", [(x, y0, z - .6), (x + .05, y0, z - 1.5), tower(-.65, .6, 5.2)], .007, "paper")

def graduation():
    a, b, y = WINDOW; papers = ["navy", "chalk", "blue", "clay"]
    bunting("room", (a - .3, y, 12.4), (b + .3, y, 11.7), 1.5, 13, .95, papers); bunting("room", (a - .3, y - .2, 10.2), (b + .3, y - .2, 10.6), 1.3, 13, .85, papers[::-1])
    cap = at(*tower(-.9, -.15, 5.2), .3, -.05); lathe("desk", "navy", [(.62, 0), (.64, .02), (.66, .42), (.0, .44)], cap); ob = box("desk", "navy", 0, 0, .47, 1.95, 1.95, .06, .015, 3); ob.matrix_world = cap @ ob.matrix_world
    ob = cyl("desk", "chalk", 0, 0, .52, .06, .05, "z", .015, 24); ob.matrix_world = cap @ ob.matrix_world; tube("desk", "chalk", [tuple(cap @ Vector(p)) for p in ((0, 0, .53), (-.5, -.5, .52), (-.95, -.97, .5), (-1.0, -1.02, .3), (-1.0, -1.03, .05))], .022, 5, 8)
    for k in range(10): t = k * .628; p = cap @ Vector((-1.0, -1.03, .05)); cord("desk", [p, p + Vector((.05 * math.cos(t), .05 * math.sin(t), -.3))], .012, "chalk")
    d = at(4.0, -2.95, .19, -.3, 0, math.pi / 2); lathe("desk", "chalk", [(.13, -.95), (.19, -.95), (.19, .95), (.13, .95), (.12, .9), (.12, -.9), (.13, -.95)], d); lathe("desk", "blue", [(.2, -.09), (.205, -.08), (.205, .08), (.2, .09)], d); shadow(4.0, -2.95, 2.4, .75, -.3)
    for s in (-1, 1): p = at(4.0, -2.95, .37, -.3); tube("desk", "blue", [tuple(p @ Vector(q)) for q in ((0, 0, 0), (.02, s * .2, .1), (.0, s * .32, .03), (0, s * .14, -.02), (0, 0, 0))], .024, 4, 6)

def independence():
    a, b, y = WINDOW; papers = ["blue", "chalk", "navy", "paper", "clay"]
    for k in range(3): bunting("room", (a - .4, y - .25 * k, 13.6 - 1.7 * k), (b + .4, y - .25 * k, 13.1 - 1.5 * k), 1.2 + .2 * k, 15, .8, papers[k:] + papers[:k])
    for x0, x1, z in ((-13.5, -5, 12.6), (-5, 3.8, 12.6)): bunting("room", (x0, 8.5, z), (x1, 8.5, z), 1.4, 13, .85, papers)
    bunting("desk", *MONITOR, .2, 17, .3, papers)
    sun = at(-7.9, -1.0, 1.05, .15); slab("desk", "blue", star(8, .64, .36, 0), .05, sun, .012); ob = cyl("desk", "paper", 0, 0, 0, .3, .09, "y", .02, 48); ob.matrix_world = sun @ ob.matrix_world; ob = ring("desk", "navy", 0, -.045, 0, .3, .02, "y", 48, 6); ob.matrix_world = sun @ ob.matrix_world
    cyl("desk", "alu", -7.9, -.97, .25, .025, .5, "z", .004, 14); cyl("desk", "navy", -7.9, -.97, .04, .3, .08, "z", .02, 40); shadow(-7.9, -.97, 1.2, 1.2)
    for x, y0, m in ((3.75, -2.9, "blue"), (4.5, -3.2, "chalk")):          # paper pinwheels in a small foot
        cyl("desk", "paper", x, y0, .55, .022, 1.1, "z", .003, 12); cyl("desk", "navy", x, y0, .05, .2, .1, "z", .02, 32); shadow(x, y0, .8, .8); c = Vector((x, y0 - .05, 1.12)); ball("desk", "steel", c - Vector((0, .06, 0)), .04, 1, 1)
        for i in range(4): t = i * math.pi / 2 + .3; u, v = Vector((math.cos(t), 0, math.sin(t))), Vector((-math.sin(t), 0, math.cos(t))); mesh("desk", m if i % 2 else "clay", [c, c + u * .46, c + u * .42 + v * .26 - Vector((0, .13, 0)), c - Vector((0, .05, 0))], [(0, 1, 2, 3), (3, 2, 1, 0)], None)

def plane(place, x, y, z, a, tilt, lean, s, m="chalk"):
    p = [(0, 1, 0), (-.62, -.7, .1), (-.07, -.7, .06), (0, -.72, -.26), (.07, -.7, .06), (.62, -.7, .1)]; f = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)]
    mesh(place, m, p, f + [g[::-1] for g in f], at(x, y, z, a, tilt, lean, s))

def school():
    a, b, y = WINDOW
    for x, z, t, m in ((7.0, 9.6, .9, "blue"), (9.7, 11.0, 1.3, "navy"), (11.7, 8.9, .5, "clay"), (13.7, 10.6, 1.1, "blue")): plane("room", x, y - .4, z, t + 1, .5, .35, 1.5, m); cord("room", [(x, y - .4, z + .1), (x, y - .4, 14.4)], .014, "paper")
    lathe("desk", "blue", [(.62 * math.sin(i / 20 * math.pi), -.62 * math.cos(i / 20 * math.pi)) for i in range(21)], at(-7.85, -1.0, 1.02, 0, .41), 48)
    for i, r in ((-.34, .52), (0, .622), (.34, .52)): ob = ring("desk", "chalk", 0, 0, i, r, .008, "z", 64, 6); ob.matrix_world = at(-7.85, -1.0, 1.02, 0, .41) @ ob.matrix_world
    for k in range(3): ob = ring("desk", "chalk", 0, 0, 0, .622, .008, "y", 64, 6); ob.matrix_world = at(-7.85, -1.0, 1.02, 0, .41) @ Matrix.Rotation(k * math.pi / 3, 4, "Z") @ ob.matrix_world
    ob = ring("desk", "steel", 0, 0, 0, .7, .03, "x", 64, 8); ob.matrix_world = at(-7.85, -1.0, 1.02, .3) @ ob.matrix_world; cyl("desk", "steel", -7.85, -1.0, .2, .04, .26, "z", .005, 20); cyl("desk", "navy", -7.85, -1.0, .05, .42, .1, "z", .025, 48); shadow(-7.85, -1.0, 1.6, 1.6)
    for i, (w, d, m, t) in enumerate(((1.7, 1.25, "navy", .3), (1.6, 1.2, "clay", .18), (1.5, 1.1, "blue", .36))):
        for q, mm, h in ((0, m, .16), (1, "chalk", .11)): box("desk", mm, 4.1, -2.95, .09 + i * .17, w + (.012 if q else 0) - .02 * q, d - .06 * q, h, .025, 3, Matrix.Rotation(t, 4, "Z"))
    shadow(4.1, -2.95, 2.6, 2.0, .28); ruler = at(4.05, -3.0, .56, .75); ob = box("desk", "chalk", 0, 0, 0, 1.75, .24, .03, .006, 2); ob.matrix_world = ruler
    for k in range(17): ob = box("desk", "ink", -.8 + k * .1, -.07 if k % 5 else -.05, .017, .008, .07 if k % 5 else .11, .004, 0); ob.matrix_world = ruler @ ob.matrix_world
    plane("desk", 5.15, -3.55, .17, .7, 0, .25, .5); shadow(5.15, -3.55, .9, .9)

def pumpkin(x, y, r, a, m, face=False):
    n, k = 72, 18; lobe = lambda t: 1 - .1 * (1 - abs(math.sin(t * 4.5)) ** .6); q = at(x, y, r * .74, a)
    shape = lambda t, v: (r * lobe(t) * math.sin(v) ** .82 * math.cos(t), r * lobe(t) * math.sin(v) ** .82 * math.sin(t), -r * .78 * math.cos(v) - (r * .12 * math.exp(-((math.pi - v) / .35) ** 2)))
    p = [shape(i / n * math.tau, .02 + (math.pi - .04) * j / k) for i in range(n) for j in range(k + 1)]
    finish(mesh("desk", m, p, [(i * (k + 1) + j, (i + 1) % n * (k + 1) + j, (i + 1) % n * (k + 1) + j + 1, i * (k + 1) + j + 1) for i in range(n) for j in range(k)], q, True))
    tube("desk", "ink" if m != "navy" else "clay", [tuple(q @ Vector(v)) for v in ((0, 0, r * .58), (.02 * r, 0, r * .8), (.14 * r, .04 * r, r * .98))], r * .085, 6, 6); shadow(x, y, r * 2.9, r * 2.9)
    if not face: return
    def cut(points, fine=5):                                # the lit openings follow the curve of the skin
        c = (sum(u for u, _ in points) / len(points), sum(v for _, v in points) / len(points)); ps = []; fs = []
        skin = lambda u, v: Vector(shape(-math.pi / 2 + u, v)) * 1.012
        for a, b in zip(points, points[1:] + points[:1]):
            base = len(ps); row = lambda i: base + i * (i + 1) // 2
            for i in range(fine + 1):
                for j in range(i + 1): t = i / fine; w = j / i if i else 0; ps.append(skin(c[0] + t * (a[0] + (b[0] - a[0]) * w - c[0]), c[1] + t * (a[1] + (b[1] - a[1]) * w - c[1])))
            for i in range(fine):
                for j in range(i + 1):
                    fs.append((row(i) + j, row(i + 1) + j, row(i + 1) + j + 1))
                    if j < i: fs.append((row(i) + j, row(i + 1) + j + 1, row(i) + j + 1))
        mesh("desklantern", "glow_lamp", ps, fs, q)
    for s in (-1, 1): cut([(s * .15, 1.84), (s * .56, 1.8), (s * .38, 2.22)][::s])
    cut([(-.07, 1.72), (.07, 1.72), (0, 1.86)])
    top = [(-.62 + 1.24 * i / 8, 1.42 - .17 * (1 - (i / 4 - 1) ** 2) + (.1 if i % 2 else 0)) for i in range(9)]; low = [(.5 - 1.0 * i / 6, 1.24 - .2 * (1 - (i / 3 - 1) ** 2) + (.08 if i % 2 else 0)) for i in range(7)]
    for i in range(8):
        j = min(5, int(i * 6 / 8)); cut([top[i], top[i + 1], low[5 - j], low[6 - j]][::-1])

def bat(place, x, y, z, s, m="ink", a=0):
    half = [(0, .16), (.08, .3), (.12, .2), (.34, .3), (.95, .42), (.8, .1), (.62, .02), (.5, -.16), (.36, -.04), (.2, -.2), (.08, -.1), (0, -.3)]; slab(place, m, half + [(-u, v) for u, v in half[-2:0:-1]], .03, at(x, y, z, a, 0, 0, s), 0)

def halloween():
    a, b, y = WINDOW
    for x, z, s, t in ((6.8, 11.2, .9, .3), (8.4, 9.4, .7, -.2), (9.9, 11.6, 1.0, .1), (11.4, 9.9, .75, .4), (13.0, 11.3, .95, -.3), (14.2, 9.2, .7, .2)): bat("room", x, y - .3, z, s, "ink" if s > .8 else "navy", t); cord("room", [(x, y - .3, z + .2 * s), (x, y - .3, 14.4)], .012, "ink")
    lights("room", swag((a, y, 13.4), (b, y, 13.4), 1.5), 20, .1)
    c = Vector((a - .3, y + .1, 13.8)); rays = [(math.cos(t), math.sin(t)) for t in (-1.55, -1.2, -.85, -.5, -.15)]          # a web in the corner
    for u, v in rays: cord("room", [c, c + Vector((u, 0, v)) * 4.2], .014, "paper")
    for r in (1, 1.8, 2.7, 3.6): cord("room", [c + Vector((u, 0, v)) * r * (1 if i % 2 == 0 else .9) for i, (u, v) in enumerate((x for p, q in zip(rays, rays[1:] + rays[-1:]) for x in (p, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2))))], .012, "paper")
    pumpkin(3.75, -2.85, .78, -.05, "clay", True); pumpkin(4.95, -2.7, .5, .6, "chalk"); pumpkin(4.6, -3.55, .34, .2, "navy"); pumpkin(-7.9, -1.1, .55, .3, "chalk", True)
    for x, z, s in ((-5.6, 4.72, .42), (-1.75, 4.76, .34)): bat("desk", x, .2, z, s)
    lights("desk", swag(*EDGE, .1), 11, .04)

THEMES = {f.__name__: f for f in (newyear, valentines, graduation, independence, school, halloween, christmas)}

def join(group):
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); slots = []
    for o in GROUPS[group]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); m = o.data.materials[0]
        if m not in slots: slots.append(m)
        me.polygons.foreach_set("material_index", [slots.index(m)] * len(me.polygons)); bm.from_mesh(me)
    new = bpy.data.meshes.new(group); bm.to_mesh(new); bm.free()
    for m in slots: new.materials.append(m)
    return bpy.data.objects.new(group, new)

if __name__ == "__main__":
    for name in [a for a in sys.argv[2:] if a in THEMES] or list(THEMES):
        for o in list(scene.collection.objects): bpy.data.objects.remove(o)
        GROUPS.clear(); random.seed(7); THEMES[name](); bpy.context.view_layer.update(); whole = [join(g) for g in list(GROUPS)]
        for o in list(scene.collection.objects): bpy.data.objects.remove(o)
        for o in whole: scene.collection.objects.link(o); o.name = o.name.split(".")[0]
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{name}.glb"), export_image_format="NONE", export_yup=True, export_animations=False, export_texcoords=True)
        print("holiday", name, [(o.name, len(o.data.polygons)) for o in whole], flush=True)
