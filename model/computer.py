"""Models the ACEL computer, bakes its light and exports it for the website.

Run from this folder with Blender's Python module (pip install bpy==5.3.1 pillow numpy):
    python computer.py [output folder] [--draft]
1 unit is 10 cm. Z is up and the viewer stands on the -Y side.
"""
from kit import *

# ---------- case ----------
L, R, B, TOP, F, K = -2.25, 2.25, .14, 5.2, -1.15, 1.15   # left, right, bottom, top, glass side, back
# The panels meet edge to edge. Two surfaces in the same place would bake as dirty speckles.
M0 = F + .082                                              # everything starts behind the front frame
box("case", "white", 0, (M0 + K) / 2, B + .06, R - L, K - M0, .12, .012, 3)
box("case", "white", -.013, 1.1, (B + .121 + TOP - .072) / 2, R - L - .138, .1, TOP - B - .193, .012, 3)
plate("case", "white", rrect(0, (B + TOP) / 2, R - L, TOP - B, .05), [rrect(0, (B + .16 + TOP - .1) / 2, R - L - .2, TOP - B - .26, .04)], .08, Matrix.Translation((0, F + .04, 0)) @ FRONT, .012)
for x in (-1.9, 1.9):
    for y in (-.85, .85): cyl("case", "alu", x, y, .07, .17, .14, bevel=.02)
# Top panel with slots over the radiator, and the controls at the front
slots = [rrect(-1.75 + i * .16, 0, .075, 1.5, .037, 5) for i in range(17)]
plate("case", "white", rrect(0, (M0 + K) / 2, R - L, K - M0, .02), slots + [rrect(1.98, y, w, h, .004, 2) for y, w, h in ((-.3, .06, .135), (.06, .06, .135), (.4, .036, .092))], .07, Matrix.Translation((0, 0, TOP - .035)))
box("case", "ink", -.47, 0, TOP - .1, 2.9, 1.7, .02, 0)
# Front face: one clean panel with two slim intake slots (many thin fins would shimmer on small screens)
front = Matrix.Translation((R - .04, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
MID, HIGH = (B + .121 + TOP - .072) / 2, TOP - B - .193
plate("case", "white", rrect((M0 + K) / 2, MID, K - M0, HIGH, .012), [rrect(y, MID, .055, HIGH - .7, .0275) for y in (-.82, .9)], .08, front, .01)
box("case", "ink", R - .16, 0, MID, .02, 2.1, HIGH - .1, 0)
# Rear face: fan opening and connector cutout
back = Matrix.Translation((L + .03, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
plate("case", "white", rrect((M0 + K) / 2, (B + .121 + TOP - .072) / 2, K - M0, TOP - B - .193, .01), [circle(-.25, 3.9, .57), rrect(.42, 3.65, .5, 1.7, .02), rrect(-.3, 2.52, 1.2, .12, .02), rrect(-.3, 3.06, .9, .12, .02)], .05, back)
# Tray behind the board, cable openings, power supply cover
plate("case", "white", rrect(0, 2.98, 4.3, 3.7, .02), [rrect(.72, 3.75, .2, .9, .08), rrect(.72, 2.2, .2, .7, .08)], .04, Matrix.Translation((0, .74, 0)) @ FRONT)
for z, h in ((3.75, .9), (2.2, .7)):
    plate("case", "rubber", rrect(.72, z, .26, h + .06, .1), [rrect(.72, z, .15, h - .05, .07)], .05, Matrix.Translation((0, .72, 0)) @ FRONT)
box("case", "ink", .73, .95, 3, .4, .02, 2.8, 0)
plate("case", "white", rrect(-.12, .0265, 4.1, 1.697, .02), [rrect(-1.6 + i * .15, 0, .07, 1.1, .035, 5) for i in range(13)], .05, Matrix.Translation((0, -.17, 1.2)))
box("case", "ink", -.75, -.17, 1.1, 2.2, 1.3, .02, 0)
box("case", "white", -.12, -1.02, .7125, 4.1, .05, 1.025, .012, 3)
text("case", "navy", "MPC - ACEL", -1.95, -1.048, .5, .17, align="LEFT")
for i in range(9): box("case", "ink", .95 + i * .09, -1.047, .7, .035, .01, .5, .003, 1)
# Bracket that holds the three side fans
FANS = [1.86, 3.06, 4.26]
plate("case", "white", rrect(1.42, 3.06, 1.24, 3.68, .04), [circle(1.42, z, .575) for z in FANS], .24, Matrix.Translation((0, .55, 0)) @ FRONT, .012)
for z in FANS:
    for sx in (-1, 1):
        for sz in (-1, 1): cyl("case", "steel", 1.42 + sx * .52, .42, z + sz * .52, .032, .02, "y", n=16)
    cyl("case", "white", 1.42, .6, z, .2, .1, "y")
    for a in range(4): box("case", "white", 1.42, .64, z, 1.16, .03, .05, .008, rot=Matrix.Rotation(a * math.pi / 4 + .39, 4, "Y"))
# Radiator with end tanks
box("case", "ink", -.5, .1, 4.83, 2.5, 1.2, .24, 0)
for i in range(46): box("case", "shade", -1.7 + i * .0533, .1, 4.82, .008, 1.18, .27, 0)
for x in (-1.83, .84): box("case", "ink", x, .1, 4.83, .24, 1.24, .3, .05, 3)
# Controls: power, two USB-A, one USB-C
PX, PY = 1.98, -.78
cyl("case", "ink", PX, PY, TOP, .155, .012, n=64); ring("glow_power", "glow_gold", PX, PY, TOP + .008, .138, .011, "z")
cyl("case", "steel", PX, PY, TOP + .012, .118, .035, bevel=.012, n=64)
USB = [(PX, -.3), (PX, .06)]
for x, y in USB:
    plate("case", "steel", rrect(x, y, .19, .24, .02), [rrect(x, y, .058, .132, .006, 2)], .012, Matrix.Translation((0, 0, TOP + .004)), .003)
    box("case", "ink", x, y, TOP - .1, .1, .2, .01, 0); box("case", "blue", x - .013, y, TOP - .05, .02, .112, .09, .002, 1)
plate("case", "steel", rrect(PX, .4, .12, .19, .03), [rrect(PX, .4, .034, .09, .016, 5)], .012, Matrix.Translation((0, 0, TOP + .004)), .003)
box("case", "ink", PX, .4, TOP - .09, .06, .12, .01, 0)

# ---------- motherboard ----------
Y = .66                                           # front surface of the board
box("board", "board", -.75, Y + .015, 3.05, 2.5, .03, 3.1, .004, 1)
BUSY = []
def block(material, x, z, w, h, out, bevel=.01, seg=2, base=0, pad=.02):
    BUSY.append((x - w / 2 - pad, z - h / 2 - pad, x + w / 2 + pad, z + h / 2 + pad))
    return box("board", material, x, Y - base - out / 2, z, w, out, h, bevel, seg)
for x in (-1.9, -.75, .4):
    for z in (1.62, 3.05, 4.5): cyl("board", "steel", x, Y - .01, z, .05, .03, "y", n=20); BUSY.append((x - .08, z - .08, x + .08, z + .08))
CX, CZ = -.88, 3.58
block("shade", CX, CZ, .98, 1.02, .03, .03); block("steel", CX, CZ, .82, .82, .06, .05, 3, .03)
for sx in (-1, 1):
    for sz in (-1, 1): cyl("board", "gold", CX + sx * .42, Y - .09, CZ + sz * .43, .045, .12, "y", n=24)
box("board", "steel", CX, Y - .14, CZ, .74, .12, .74, .05, 3)                    # cold plate
cyl("board", "white", CX, Y - .36, CZ, .44, .36, "y", .035, 96)
ring("glow_pump", "glow_gold", CX, Y - .5, CZ, .415, .016)
ring("board", "gold", CX, Y - .54, CZ, .375, .012)
for sz, z2 in ((-.1, 4.72), (.12, 4.86)):                                       # coolant tubes
    x0 = CX + .12 + sz; tube("board", "rubber", [(x0, Y - .36, CZ + .4), (x0 + .02, Y - .42, CZ + .72), (x0 + .5, Y - .62, 4.42), (.35 + sz, Y - .7, z2 - .1), (.8, Y - .72 - sz * .9, z2)], .062, 12, 16)
    cyl("board", "gold", x0, Y - .36, CZ + .42, .085, .1); cyl("board", "gold", .76, Y - .72 - sz * .9, z2, .085, .1, "x")
# Regulators with finned coolers, coils and capacitors
def cooler(x, z, w, h, out, vertical):
    block("gunmetal", x, z, w, h, .09, .015)
    n = int((h if vertical else w) / .062)
    for i in range(n):
        t = (i - (n - 1) / 2) * .062
        box("board", "gunmetal", x if vertical else x + t, Y - .09 - (out - .09) / 2, z + t if vertical else z, w if vertical else .03, out - .09, .03 if vertical else h, .006, 1)
cooler(-1.72, 3.6, .34, 1.25, .46, True); cooler(-.9, 4.42, 1.25, .24, .4, False)
box("board", "alu", -1.545, Y - .3, 3.6, .012, .05, 1.2, .003, 1)
for i in range(9): block("shade", -1.46, 3.05 + i * .135, .1, .1, .1, .012); block("gold", -1.46, 3.05 + i * .135, .05, .05, .004, 0, 1, .1, 0)
for i in range(8): block("shade", -1.36 + i * .135, 4.23, .1, .1, .1, .012)
def cap(x, z): cyl("board", "steel", x, Y - .05, z, .034, .1, "y", .008, 20); cyl("board", "ink", x, Y - .101, z, .02, .002, "y", 0, 12); BUSY.append((x - .05, z - .05, x + .05, z + .05))
for i in range(7): cap(-.3, 3.1 + i * .13)
for i in range(6): cap(-1.25 + i * .13, 3.0)
# Rear connector cover
block("gunmetal", -1.98, 3.62, .2, 1.75, .62, .03, 3); box("board", "alu", -1.98, Y - .63, 3.62, .03, .01, 1.5, .003, 1)
# Memory: four sticks in slots
RAM = [-.14, .02, .18, .34]
for i, x in enumerate(RAM):
    block("ink", x, 3.6, .075, 1.5, .1, .008); 
    for z in (2.85, 4.35): box("board", "white", x, Y - .09, z, .07, .16, .07, .01)
    box("board", "board", x, Y - .27, 3.6, .018, .4, 1.33, .002, 1)
    for s in (-1, 1):
        box("board", "white", x + s * .028, Y - .3, 3.6, .03, .34, 1.35, .01)
        for k in range(3): box("board", "ink", x + s * .044, Y - .28, 3.2 + k * .4, .003, .16, .3, .001, 1)
    box("glow_ram%d" % i, "glow_white", x, Y - .5, 3.6, .068, .06, 1.33, .02, 3)
    for k in range(9): box("board", "gold", x, Y - .115, 3.02 + k * .145, .02, .03, .1, 0)
# Power connector and sleeved cables
block("ink", .44, 2.42, .14, .62, .2, .012)
for i in range(10):
    for j in range(2):
        z = 2.14 + i * .062; x = .41 + j * .058
        tube("board", "white" if (i + j) % 3 else "navy", [(x, Y - .19, z), (x + .02, Y - .36 - j * .07, z), (.6, Y - .4 - j * .07, z - .03), (.71, Y - .2, z - .06), (.72, Y + .12, z - .08)], .024, 6, 8)
# Slot covers, small connectors, chipset
block("gunmetal", -.02, 1.86, .72, .56, .1, .03, 3); box("board", "gold", -.02, Y - .103, 1.62, .6, .01, .014, .003, 1)
for i in range(3): block("ink", .42, 1.62 + i * .16, .1, .13, .12)
block("ink", -1.7, 1.75, .18, .18, .05, .02)
# Graphics card, lying flat with its edge to the viewer
GZ = 2.27
block("ink", -1.05, GZ + .16, 1.0, .08, .12)
box("board", "board", -.6, -.05, GZ + .17, 2.9, 1.2, .02, .004, 1)
box("board", "gunmetal", -.6, -.1, GZ + .2, 3.0, 1.28, .03, .012)                   # backplate
box("board", "white", -.6, -.1, GZ - .02, 3.0, 1.3, .3, .05, 4)
box("board", "ink", -.6, -.752, GZ - .02, 2.5, .012, .15, .004, 1)
box("board", "alu", -.6, -.752, GZ + .1, 2.9, .012, .012, .003, 1)

box("glow_gpu", "glow_white", .12, -.76, GZ - .02, .9, .012, .03, .004, 2)
for i in range(30): box("board", "steel", -1.95 + i * .094, -.1, GZ - .19, .008, 1.1, .06, 0)
for x in (-1.55, -.6, .35): ring("board", "white", x, -.1, GZ - .27, .43, .03, "z", 56, 8)
box("board", "steel", -2.17, -.12, GZ, .02, 1.2, .46, .004, 1)
# Network card above it, seen from above
NZ = 2.86
block("ink", -1.55, NZ, .36, .07, .12)
box("board", "board", -1.35, .2, NZ, 1.35, .72, .025, .004, 1)
box("board", "steel", -2.1, .15, NZ + .07, .02, .85, .3, .004, 1)
box("board", "steel", -1.86, .14, NZ + .09, .42, .32, .17, .01); box("board", "ink", -1.86, .14, NZ + .177, .3, .2, .004, 0)
box("board", "chip", -1.2, .22, NZ + .03, .3, .3, .04, .008); box("board", "gold", -1.2, .22, NZ + .052, .2, .2, .006, .003)
text("board", "ink", "NET", -1.2, .22, NZ + .056, .085, Matrix.Identity(4), .002)
box("board", "ink", -1.5, .1, NZ + .05, .16, .22, .08, .01); box("board", "ink", -1.5, .36, NZ + .05, .16, .16, .08, .01)
for i in range(5): cyl("board", "steel", -.93, -.02 + i * .1, NZ + .06, .03, .09, n=18)
for i in range(7): box("board", "shade", -1.42 + i * .07, -.08, NZ + .02, .035, .05, .02, .003, 1)
for i in range(12): box("board", "gold", -1.68 + i * .03, .57, NZ, .018, .05, .027, 0)
for i in range(6): tube("board", "gold", [(-1.42, .02 + i * .05, NZ + .0135), (-1.38, .03 + i * .05, NZ + .0135), (-1.35, .1 + i * .045, NZ + .0135)], .004, 4, 2)
for i, m in enumerate(("glow_gold", "glow_white")): box("glow_net%d" % i, m, -1.72 , -.08 + i * .44, NZ + .04, .06, .035, .05, .005, 1)
# Solid state drive under the graphics card
SX, SZ = -1.28, 1.74
BUSY.append((SX - .5, SZ - .16, SX + .5, SZ + .16))
box("board", "ink", SX + .47, Y - .035, SZ, .1, .07, .26, .008)
box("board", "white", SX, Y - .06, SZ, .86, .018, .235, .003, 1)
for x, w in ((-.24, .27), (.06, .27)): box("board", "chip", SX + x, Y - .083, SZ, w, .03, .2, .006)
box("board", "chip", SX + .3, Y - .08, SZ, .14, .025, .14, .005)
text("board", "white", "FILES", SX + .06, Y - .099, SZ + .02, .075, depth=.001)
for i in range(18): box("board", "gold", SX + .41, Y - .06, SZ - .1 + i * .0115, .03, .021, .007, 0)
cyl("board", "gold", SX - .43, Y - .075, SZ, .045, .02, "y", n=24)
box("glow_ssd", "glow_gold", SX + .3, Y - .075, SZ - .095, .05, .02, .02, .004, 1)
# Tiny parts scattered over the free space
free = lambda x, z: not any(a < x < c and b < z < d for a, b, c, d in BUSY)
PARTS = []
while len(PARTS) < 330:
    x, z = random.uniform(-1.85, .42), random.uniform(1.58, 4.5)
    if not free(x, z) or any(abs(x - a) < .06 and abs(z - b) < .05 for a, b in PARTS): continue
    PARTS.append((x, z)); turn = random.random() < .5; w, h = (.026, .014) if turn else (.014, .026)
    kind = random.random()
    if kind < .12: box("board", "chip", x, Y - .01, z, .07, .02, .05, .003, 1)
    else:
        box("board", "chip" if kind < .6 else "gold", x, Y - .007, z, w, .014, h, 0)
        for s in (-1, 1): box("board", "steel", x + (s * .015 if turn else 0), Y - .006, z + (0 if turn else s * .015), .006 if turn else .016, .015, .016 if turn else .006, 0)

# ---------- monitor, keyboard, mouse ----------
MX, MY, MZ = -3.75, .35, 2.75
box("desk", "ink", MX, MY, MZ, 6.05, .13, 3.52, .045, 4); box("desk", "white", MX, MY + .11, MZ, 5.9, .12, 3.36, .05, 4)
box("desk", "white", MX, MY + .3, MZ - .2, 2.2, .3, 1.5, .1, 4)
box("desk", "alu", MX, MY + .5, 1.47, .55, .12, 2.8, .03, 3); box("desk", "alu", MX, MY + .2, .05, 2.4, 1.9, .1, .04, 4)
box("desk", "alu", MX, MY - .068, MZ - 1.715, .5, .006, .018, .002, 1)
KX, KY = -3.95, -2.35
box("desk", "alu", KX, KY, .1, 4.3, 1.55, .17, .06, 4)
box("desk", "ink", KX, KY, .185, 4.14, 1.4, .012, .004)
def key(x, y, w, material):
    me = bpy.data.meshes.new("key"); bm = bmesh.new(); hw, hd = w / 2 - .013, .127
    v = [bm.verts.new(p) for p in [(-hw, -hd, 0), (hw, -hd, 0), (hw, hd, 0), (-hw, hd, 0), (-hw + .03, -hd + .025, .13), (hw - .03, -hd + .025, .13), (hw - .03, hd - .035, .13), (-hw + .03, hd - .035, .13)]]
    for f in [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]: bm.faces.new([v[i] for i in f])
    bm.to_mesh(me); bm.free(); finish(add("desk", me, material, Matrix.Translation((x, y, .2))), .02, 2)
LEGEND = ["` 1 2 3 4 5 6 7 8 9 0 - = back".split(), "tab Q W E R T Y U I O P [ ] \\".split(), "caps A S D F G H J K L ; ' enter".split(), "shift Z X C V B N M , . / shift".split(), []]
for r, widths in enumerate([[1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [1.75, 1], [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1]]):
    x = KX - 2.05; unit = 4.1 / sum(widths)
    for i, w in enumerate(widths):
        accent = (r, i) in ((0, 0), (2, 12)); side = i == 0 or i == len(widths) - 1 or (r == 4 and i != 3)
        key(x + w * unit / 2, KY + .54 - r * .27, w * unit, "navy" if accent or side else "keycap")
        if i < len(LEGEND[r]): t = LEGEND[r][i]; text("desk", "navy" if (r, i) not in ((0, 0), (2, 12)) and i not in (0, len(widths) - 1) else "chalk", t, x + (.085 if len(t) == 1 else .07), KY + .575 - r * .27, .3312, .078 if len(t) == 1 else .052, Matrix.Identity(4), 0, "LEFT", 1)
        x += w * unit
me = bpy.data.meshes.new("mouse"); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=28, radius=1)
for v in bm.verts:
    x, y, z = v.co; sq = lambda t, e: math.copysign(abs(t) ** e, t)
    v.co = (sq(x, .8) * (.31 - .03 * y), sq(y, .85) * .56, max(0, sq(z, .8)) * (.33 - .07 * y + .02))
bm.to_mesh(me); bm.free(); finish(add("desk", me, "white", Matrix.Translation((-1.15, -2.4, .03)) @ Matrix.Rotation(-.15, 4, "Z")))
cyl("desk", "alu", -1.1, -2.72, .33, .055, .05, "x", .012, 28)
tube("desk", "rubber", [(KX, KY + .75, .1), (KX - .1, KY + 1.4, .05), (KX + .8, KY + 2, .05), (KX + .7, KY + 3.6, .05)], .035)

# Cables behind the monitor and the tower, thumb screws and small case hardware
tube("desk", "rubber", [(MX + .3, MY + .45, 1.9), (MX + .5, 1.5, 1.0), (MX + .9, 2.3, .06), (MX + 1.7, 2.75, .05), (MX + 1.9, 3.0, -.7)], .04)
tube("desk", "rubber", [(MX - .3, MY + .45, 1.9), (MX - .35, 1.6, .8), (MX - .1, 2.4, .05), (MX + .5, 2.78, .04), (MX + .6, 3.0, -.7)], .045)
for x in (-1.98, 1.78):
    for z in (.42, 1.0): cyl("case", "steel", x, -1.05, z, .034, .014, "y", .004, 20); cyl("case", "ink", x, -1.058, z, .015, .004, "y", 0, 6)

# ---------- moving and glowing parts, kept separate ----------
def rotor(name, x, y, z, r, turn=Matrix.Identity(4), blades=9):
    vs, fs = [], []; nu, nv = 9, 7
    for b in range(blades):
        base = len(vs)
        for side in (0, 1):
            for i in range(nu):
                t = i / (nu - 1); rad = r * (.3 + .66 * t); sweep = .55 * t * t
                for j in range(nv):
                    s = j / (nv - 1) - .5; a = b / blades * math.tau + sweep + s * (.62 - .1 * t)
                    d = s * (.2 - .06 * t) + .03 * math.cos(s * math.pi) + (side - .5) * .012
                    vs.append((rad * math.cos(a), d, rad * math.sin(a)))
            for i in range(nu - 1):
                for j in range(nv - 1):
                    q = base + side * nu * nv + i * nv + j; f = (q, q + 1, q + nv + 1, q + nv); fs.append(f if side else f[::-1])
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); ob = add(name, me, "smoke")
    for p in me.polygons: p.use_smooth = True
    cyl(name, "white", 0, 0, 0, r * .31, .15, "y", .02, 48); cyl(name, "alu", 0, -.077, 0, r * .12, .006, "y", .002, 32)
    for o in GROUPS[name]: o.matrix_world = Matrix.Translation((x, y, z)) @ turn @ o.matrix_world
DOWN = Matrix.Rotation(math.pi / 2, 4, "X"); GFANS = (-1.55, -.6, .35)
for i, x in enumerate(GFANS): rotor("gfan%d" % i, x, -.1, GZ - .27, .42, DOWN, 11)
for i, z in enumerate(FANS):
    rotor("rotor%d" % i, 1.42, .53, z, .56); ring("glow_fan%d" % i, "glow_blue", 1.42, .44, z, .585, .014)
def screen(name, x, y, z, points):
    xs, zs = [p[0] for p in points], [p[1] for p in points]
    me = bpy.data.meshes.new(name); me.from_pydata([(u, 0, v) for u, v in points], [], [tuple(range(len(points)))])
    uv = me.uv_layers.new(name="UVMap")
    for l, (u, v) in zip(uv.data, points): l.uv = ((u - min(xs)) / (max(xs) - min(xs)), (v - min(zs)) / (max(zs) - min(zs)))
    add(name, me, "screen", Matrix.Translation((x, y, z)))
screen("screen_monitor", MX, MY - .0665, MZ, [(-2.92, -1.6425), (2.92, -1.6425), (2.92, 1.6425), (-2.92, 1.6425)])
screen("screen_pump", CX, Y - .5415, CZ, circle(0, 0, .366, 64))
# USB drive: its plug tip is at the origin, so the page can slide it into the port
UX, UY = USB[0]
box("drive", "steel", 0, 0, .09, .045, .115, .22, .004, 1)
for s in (-1, 1): box("drive", "ink", .0235, s * .028, .12, .002, .024, .03, 0)
box("drive", "alu", 0, 0, .56, .15, .3, .74, .045, 5); box("drive", "gold", 0, 0, .225, .153, .303, .05, .015, 3)

# ---------- place the tower ----------
TOWER = Matrix.Translation((2.55, .25, 0)) @ Matrix.Rotation(-.34, 4, "Z")
bpy.context.view_layer.update()
STILL = {"desk", "table", "screen_monitor"}
for g, obs in GROUPS.items():
    if g in STILL: continue
    T = TOWER @ (Matrix.Translation((UX, UY, TOP + 1.2)) if g == "drive" else Matrix.Identity(4))
    for o in obs: o.matrix_world = T @ o.matrix_world

import classroom

# ---------- join each group ----------
def join(group):
    obs = GROUPS[group]; dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); slots = []
    for o in obs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: me.flip_normals()
        m = o.data.materials[0]
        if m not in slots: slots.append(m)
        k = slots.index(m)
        me.polygons.foreach_set("material_index", [k] * len(me.polygons)); bm.from_mesh(me)
    new = bpy.data.meshes.new(group); bm.to_mesh(new); bm.free()
    while new.uv_layers and not group.startswith("screen"): new.uv_layers.remove(new.uv_layers[0])
    for m in slots: new.materials.append(m)
    for o in obs: bpy.data.objects.remove(o)
    ob = bpy.data.objects.new(group, new); scene.collection.objects.link(ob)
    return ob
bpy.context.view_layer.update()
JOINED = {g: join(g) for g in list(GROUPS)}
for g, o in JOINED.items():                              # moving parts keep their own centre
    if g.startswith("rotor"): c = TOWER @ Vector((1.42, .53, FANS[int(g[-1])]))
    elif g == "drive": c = TOWER @ Vector((UX, UY, TOP + 1.2))
    elif g.startswith("gfan"): c = TOWER @ Vector((GFANS[int(g[-1])], -.1, GZ - .27))
    else: continue
    M = Matrix.Translation(c) @ TOWER.to_3x3().to_4x4() @ (DOWN if g.startswith("gfan") else Matrix.Identity(4)); o.data.transform(M.inverted()); o.matrix_world = M
print("triangles", {g: sum(len(p.vertices) - 2 for p in o.data.polygons) for g, o in JOINED.items()})

if __name__ == "__main__":
    import light
    light.run(scene, JOINED, TOWER, OUT, DRAFT, mat, MATS)
