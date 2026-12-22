"""The classroom around the computer. Floor at -7.4, table top at 0, chalkboard wall at y 9."""
from kit import *

FLOOR, BACK = -7.4, 9
# Room: floor, chalkboard wall, side walls. The left wall has window openings for the sun.
def quad(material, pts, cuts=1):
    me = bpy.data.meshes.new("quad"); me.from_pydata(pts, [], [(0, 1, 2, 3)]); add("set", me, material)
quad("tile", [(-22, -30, FLOOR), (22, -30, FLOOR), (22, BACK, FLOOR), (-22, BACK, FLOOR)])
WL, WR, WB, WT, GLASS = 5.6, 15, 1.2, 14.5, BACK + .7                     # window beside the chalkboard; its panes lie at y GLASS
for x0, x1, z0, z1 in ((-22, WL, FLOOR, 20), (WR, 22, FLOOR, 20), (WL, WR, FLOOR, WB), (WL, WR, WT, 20)): quad("wall", [(x0, BACK, z0), (x1, BACK, z0), (x1, BACK, z1), (x0, BACK, z1)])
E = GLASS + .15
quad("wall", [(WL, BACK, WB), (WL, E, WB), (WL, E, WT), (WL, BACK, WT)]); quad("wall", [(WR, E, WB), (WR, BACK, WB), (WR, BACK, WT), (WR, E, WT)])
quad("wall", [(WL, E, WT), (WR, E, WT), (WR, BACK, WT), (WL, BACK, WT)]); quad("wall", [(WL, BACK, WB), (WR, BACK, WB), (WR, E, WB), (WL, E, WB)])
box("set", "chalk", (WL + WR) / 2, BACK + .2, WB + .02, WR - WL + .5, 1.15, .14, .03, 3)                        # sill
PW, PH = (WR - WL) / 3, (WT - WB) / 2
box("set", "alu", (WL + WR) / 2, GLASS - .05, (WB + WT) / 2, WR - WL, .06, .12, 0)
for k in (1, 2): box("set", "alu", WL + k * PW, GLASS - .05, (WB + WT) / 2, .12, .06, WT - WB, 0)
for i in range(3):
    for j in range(2):
        x0, z0 = WL + i * PW, WB + j * PH; quad("sky", [(x0, GLASS, z0), (x0 + PW, GLASS, z0), (x0 + PW, GLASS, z0 + PH), (x0, GLASS, z0 + PH)])
        cx, cz = x0 + PW / 2, z0 + PH / 2                                             # each pane sits in its own slim sash with a dark seal
        for s in (-1, 1):
            box("set", "alu", cx + s * (PW / 2 - .095), GLASS - .1, cz, .17, .2, PH - .02, .02, 2); box("set", "alu", cx, GLASS - .092, cz + s * (PH / 2 - .1), PW - .37, .18, .16, .015, 2)
            box("set", "ink", cx + s * (PW / 2 - .19), GLASS - .03, cz, .025, .05, PH - .36, 0); box("set", "ink", cx, GLASS - .03, cz + s * (PH / 2 - .19), PW - .36, .05, .025, 0)
box("set", "alu", WL + PW * 1.5, GLASS - .27, WB + PH - .3, .1, .14, .5, .03, 3)                                     # handle
quad("wall", [(22, BACK, FLOOR), (22, -30, FLOOR), (22, -30, 20), (22, BACK, 20)])
X = -22
quad("wall", [(X, -30, FLOOR), (X, BACK, FLOOR), (X, BACK, 1), (X, -30, 1)]); quad("wall", [(X, -30, 14), (X, BACK, 14), (X, BACK, 20), (X, -30, 20)])
for y in (6.5, -3.5, -13.5, -23.5): box("set", "wall", X, y, 7.5, .5, 2.6, 13, 0)
for y in (1.5, -8.5):
    for k in (-1.85, 0, 1.85): box("set", "alu", X, y + k * 1.0, 7.5, .3, .18, 13, .02)
    for z in (1, 5.3, 9.6, 14): box("set", "alu", X, y, z, .3, 7.4, .2, .02)
quad("sky", [(X - .4, -30, 1), (X - .4, BACK, 1), (X - .4, BACK, 14), (X - .4, -30, 14)])          # what the windows show; the page colours it
box("set", "oak", 0, BACK - .08, FLOOR + .45, 44, .16, .9, .03)

# Chalkboard with frame, tray, chalk and eraser
CX, CZ, CW, CH = -4.9, 8, 18.2, 12
box("set", "slate", CX, BACK - .1, CZ, CW, .12, CH, 0)
for z in (CZ - CH / 2, CZ + CH / 2): box("set", "alu", CX, BACK - .16, z, CW + .36, .2, .18, .03, 3)
for x in (CX - CW / 2, CX + CW / 2): box("set", "alu", x, BACK - .16, CZ, .18, .2, CH, .03, 3)
box("set", "alu", CX, BACK - .5, CZ - CH / 2 - .16, CW, .75, .07, .02, 3)
for x, w, m in ((-6, .8, "chalk"), (-4.7, .6, "chalk"), (.6, .7, "mustard"), (1.6, .8, "chalk")): cyl("set", m, x, BACK - .62, CZ - CH / 2 - .06, .08, w, "x", .02, 14)
box("set", "navy", 3.1, BACK - .55, CZ - CH / 2 + .02, 1.3, .5, .28, .05); box("set", "paper", 3.1, BACK - .55, CZ - CH / 2 - .1, 1.26, .46, .12, .03)

# Low bookshelf, notice board and clock on the right
SX, SY = 17.9, 7.6
for x in (SX - 4, SX, SX + 4): box("set", "wood", x, SY + .02, FLOOR + 3.9, .2, 2.32, 7.7, .02)
for z in (.3, 3.9, 7.7): box("set", "wood", SX, SY, FLOOR + z, 8.2, 2.4, .22, .03)
box("set", "oak", SX, SY + 1.1, FLOOR + 3.9, 8, .1, 7.4, 0)
books = ["navy", "red", "paper", "mustard", "clay", "black", "navy", "clay", "chalk", "oak"]
for z in (.42, 4.02):
    for bay in (SX - 3.8, SX + .2):
        x = bay
        while x < bay + 3.1:
            w = random.uniform(.24, .55); h = random.uniform(2.2, 3.05); m = random.choice(books)
            box("set", m, x + w / 2, SY - .2 + random.uniform(-.12, .12), FLOOR + z + h / 2, w - .03, 1.7, h, .04, 3)
            if h > 2.6: box("set", "mustard" if m in ("navy", "black", "clay") else "paper", x + w / 2, SY - 1.06, FLOOR + z + h * .72, w - .08, .06, .1, .005, 1)
            x += w
top = FLOOR + 7.82
for i in range(5):                                       # a row of binders and books on top
    w, h = random.uniform(.35, .7), random.uniform(1.9, 2.9); box("set", random.choice(["navy", "paper", "red", "clay", "black"]), SX - 1.9 + i * .58, SY, top + h / 2, w * .8, 1.7, h, .03, 3)
for i, (w, m) in enumerate(((2.0, "red"), (1.9, "paper"), (1.7, "navy"))): box("set", m, SX + 2.3, SY, top + .2 + i * .36, w, 1.6, .34, .05, 3)
SX = 18.5
box("set", "cork", SX, BACK - .1, 7, 5, .14, 5, 0)
for z in (4.5, 9.5): box("set", "alu", SX, BACK - .16, z, 5.2, .16, .16, .03)
for x in (SX - 2.5, SX + 2.5): box("set", "alu", x, BACK - .16, 7, .16, .16, 5.1, .03)
for x, z, w, h, m in ((-2.3, 7.9, 1.7, 2.1, "paper"), (-.2, 8.3, 1.5, 1.2, "mustard"), (2.1, 7.7, 2, 1.5, "chalk"), (-.1, 6.2, 1.7, 2, "paper"), (-2.4, 5.6, 1.4, 1, "chalk"), (2.2, 5.7, 1.5, 1.7, "paper")):
    x, w = x * .66, w * .8; box("set", m, SX + x, BACK - .2, z, w, .03, h, 0, rot=Matrix.Rotation(random.uniform(-.05, .05), 4, "Y")); cyl("set", "red", SX + x, BACK - .25, z + h / 2 - .15, .07, .08, "y", .02, 14)
cyl("set", "paper", SX, BACK - .2, 12.6, 1.35, .24, "y", .04, 64); ring("set", "ink", SX, BACK - .3, 12.6, 1.35, .1)
for i in range(12):
    a = i * math.tau / 12; box("set", "ink", SX + math.sin(a) * 1.05, BACK - .34, 12.6 + math.cos(a) * 1.05, .07, .03, .22, 0, rot=Matrix.Rotation(a, 4, "Y"))
for a, l, w in ((-1.05, .62, .11), (1.05, .92, .08)): box("set", "ink", SX + math.sin(a) * l / 2, BACK - .37, 12.6 + math.cos(a) * l / 2, w, .03, l, .01, rot=Matrix.Rotation(a, 4, "Y"))
# Teacher's table
box("table", "wood", -.9, -.75, -.13, 15.6, 7.1, .26, .035, 4)
box("table", "oak", -.9, -.75, -.72, 14.2, 5.8, .9, .04, 3)
for x in (-8, 6.2):
    for y in (-3.8, 2.3): box("table", "oak", x, y, (FLOOR - .3) / 2, .62, .62, -FLOOR - .3, .05, 3)
box("table", "cork", -3.75, -2.36, .0065, 6.7, 2.3, .013, .004, 1)               # desk mat
# On the table: books, a mug of pencils and a notebook
for i, (w, d, m, a) in enumerate(((1.75, 1.25, "red", .1), (1.6, 1.2, "navy", -.05), (1.5, 1.1, "clay", .16))):
    box("table", m, -7.7, 1.2, .13 + i * .25, w, d, .23, .04, 3, Matrix.Rotation(a, 4, "Z")); box("table", "chalk", -7.7, 1.2, .13 + i * .25, w + .01, d - .1, .15, .01, 2, Matrix.Rotation(a, 4, "Z"))
cyl("table", "paper", 6, -2.3, .5, .36, .98, "z", .04, 48); cyl("table", "ink", 6, -2.3, .97, .31, .06, "z", 0, 40)
for i, m in enumerate(("mustard", "navy", "mustard", "black", "red")):
    a = i * 1.26; tip = Matrix.Translation((6 + math.cos(a) * .15, -2.3 + math.sin(a) * .15, .95)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(.2, 4, "Y")
    for z, r1, r2, h, mm in ((.35, .055, .055, .9, m), (.87, .055, .012, .16, "paper")):
        me = bpy.data.meshes.new("pencil"); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r1, radius2=r2, depth=h); bm.to_mesh(me); bm.free(); add("table", me, mm, tip @ Matrix.Translation((0, 0, z)))
turn = Matrix.Rotation(.28, 4, "Z")
box("table", "navy", .8, -3.1, .05, 1.7, 1.15, .09, .03, 3, turn); box("table", "paper", .8, -3.1, .1, 1.62, 1.07, .06, .01, 2, turn)
cyl("table", "black", 1.0, -3.0, .17, .04, 1.3, "x", .008, 6)

# Small lamp to the right of the case: navy foot, white stem, opal glass dome
AX_, AY_ = 6.06, 1.05
def turned(material, profile, n=56):
    """A round shape from (radius, height) pairs, bottom to top."""
    me = bpy.data.meshes.new("turned"); k = len(profile); vs = [(r * math.cos(i / n * math.tau), r * math.sin(i / n * math.tau), z) for i in range(n) for r, z in profile]
    me.from_pydata(vs, [], [(i * k + j, (i + 1) % n * k + j, (i + 1) % n * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)])
    ob = add("table", me, material, Matrix.Translation((AX_, AY_, 0)))
    for p in me.polygons: p.use_smooth = True
cyl("table", "navy", AX_, AY_, .07, .62, .14, "z", .03, 64); cyl("table", "steel", AX_, AY_, .15, .13, .03, "z", .008, 40)
cyl("table", "white", AX_, AY_, 1.5, .06, 2.72, "z", .01, 28); cyl("table", "steel", AX_, AY_, 2.9, .3, .1, "z", .02, 48)
turned("glow_lamp", [(.27, 2.93)] + [(.9 * math.cos(a) ** .8, 3.12 + (.74 if a > 0 else .2) * math.sin(a)) for a in [-1.27 + i * (1.27 + 1.5) / 20 for i in range(21)]] + [(.0, 3.862)])
cyl("table", "steel", AX_, AY_, 3.875, .07, .05, "z", .015, 28)
tube("table", "rubber", [(AX_, AY_ + .6, .05), (AX_ + .1, AY_ + 1.1, .04), (AX_ - .2, AY_ + 1.8, .04), (AX_ - .2, AY_ + 1.98, -.7)], .035)
mat("glow_lamp").node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*linear("#e9edf8"), 1)
