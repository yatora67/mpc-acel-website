"""Draws the circuit board artwork: copper traces under blue mask, pads and white print."""
import math, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

def paint(out, W=1652, H=2048):
    rnd = random.Random(3); S = 2; k = W * S / 2.5
    X = lambda x: (x + 2) * k; Z = lambda z: (4.6 - z) * k
    mask, trace, print_, gold = (15, 23, 62), (40, 56, 118), (214, 222, 242), (192, 203, 226)
    im = Image.new("RGB", (W * S, H * S), mask); d = ImageDraw.Draw(im)
    for _ in range(26):                                   # copper pours
        x, z, w, h = rnd.uniform(-2, .3), rnd.uniform(1.5, 4.4), rnd.uniform(.2, .7), rnd.uniform(.15, .6); c = 28 * S
        a, b, e, f = X(x), Z(z + h), X(x + w), Z(z); d.polygon([(a + c, b), (e, b), (e, f - c), (e - c, f), (a, f), (a, b + c)], fill=(20, 30, 78))
    def run(pts, n, gap, colour=trace, w=.006):
        """n parallel traces along a path with 45 degree corners."""
        for i in range(n):
            o = (i - (n - 1) / 2) * gap; line = []
            for j, p in enumerate(pts):
                q = pts[min(j + 1, len(pts) - 1)]; r = pts[max(j - 1, 0)]
                a1 = math.atan2(p[1] - r[1], p[0] - r[0]) if j else None; a2 = math.atan2(q[1] - p[1], q[0] - p[0]) if j < len(pts) - 1 else a1
                a1 = a2 if a1 is None else a1; m = (a1 + a2) / 2 if abs(a1 - a2) < math.pi else (a1 + a2) / 2 + math.pi; s = o / max(.3, math.cos((a1 - a2) / 2))
                line.append((X(p[0] - math.sin(m) * s), Z(p[1] + math.cos(m) * s)))
            d.line(line, fill=colour, width=max(2, int(w * k)), joint="curve")
            for e in (line[0], line[-1]): r = .008 * k; d.ellipse((e[0] - r, e[1] - r, e[0] + r, e[1] + r), fill=colour)
    for i in range(6): z = 3.15 + i * .17; run([(-.6, z), (-.45, z), (-.35, z + .1), (.38, z + .1)], 7, .016)
    run([(-.9, 3.1), (-.9, 2.75), (-.7, 2.55), (-.2, 2.55), (-.02, 2.37), (-.02, 1.9)], 14, .02)
    run([(-1.2, 3.1), (-1.2, 2.7), (-1.45, 2.45), (-1.45, 2.0), (-1.3, 1.85), (-.4, 1.85)], 10, .02)
    run([(-.35, 1.62), (-.6, 1.62), (-.72, 1.5)], 8, .018); run([(-.35, 2.0), (-1.0, 2.0), (-1.2, 2.1), (-1.9, 2.1)], 9, .02)
    run([(.12, 2.1), (.12, 2.6), (.3, 2.78), (.3, 3.0)], 7, .02); run([(-1.6, 2.95), (-1.6, 2.5), (-1.85, 2.25), (-1.85, 1.6)], 6, .02)
    run([(-1.3, 4.1), (-1.0, 4.1), (-.8, 4.3), (.3, 4.3), (.42, 4.42)], 6, .02); run([(-.7, 2.7), (-.45, 2.95), (-.45, 3.0)], 5, .018)
    for _ in range(900): x, z = X(rnd.uniform(-2, .5)), Z(rnd.uniform(1.5, 4.6)); r = rnd.choice((3, 4, 5)) * S / 2; d.ellipse((x - r, z - r, x + r, z + r), fill=(120, 136, 184)); d.ellipse((x - r / 2, z - r / 2, x + r / 2, z + r / 2), fill=(3, 12, 60))
    font = lambda s: ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), "Archivo-Bold.ttf"), int(s * k))
    def label(x, z, t, s=.045, c=print_): d.text((X(x), Z(z)), t, font=font(s), fill=c, anchor="mm")
    def frame(x, z, w, h): d.rectangle((X(x - w / 2), Z(z + h / 2), X(x + w / 2), Z(z - h / 2)), outline=print_, width=2 * S)
    frame(-.88, 3.58, 1.02, 1.06); frame(.1, 3.6, .62, 1.56); frame(-1.28, 1.74, 1.02, .33); frame(-1.1, 1.6 - .001, .54, .13)
    label(-1.62, 1.95, "M.2", .05); label(-.6, 2.0, "PCIE X16", .04); label(.33, 2.07, "ATX", .035); label(-1.7, 4.4, "CPU FAN", .03)
    for i in range(70): label(rnd.uniform(-1.95, .45), rnd.uniform(1.55, 4.55), rnd.choice("RCLQU") + str(rnd.randint(1, 499)), .019)
    for i in range(34): x = -1.6 + i * .03; d.rectangle((X(x), Z(1.56), X(x + .014), Z(1.52)), fill=gold)
    im.resize((W, H), Image.LANCZOS).save(os.path.join(out, "pcb.png"))
