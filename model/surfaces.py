"""Draws the wood grain and the chalk drawings: python surfaces.py. Writes straight into public/model."""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, "..", "public", "model"); rng = np.random.default_rng(4)

def noise(w, h, nx, ny):
    """Smooth noise from 0 to 1 that repeats at the edges."""
    g = rng.random((ny, nx)).astype(np.float32)
    def up(a, n, axis):
        m = a.shape[axis]; t = np.arange(n) * m / n; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f); s = [1, 1]; s[axis] = n; f = f.reshape(s)
        return np.take(a, i % m, axis) * (1 - f) + np.take(a, (i + 1) % m, axis) * f
    return up(up(g, h, 0), w, 1)

# Wood: growth rings cut lengthwise by the saw. The cut runs close to the core twice, which gives the arched grain.
W, H = 2048, 1024
y = np.arange(H)[:, None] / H
depth = .16 + .3 * noise(W, H, 3, 1) + .12 * noise(W, H, 5, 2)
across = 1.05 * np.sin(2 * math.pi * (y + .035 * (noise(W, H, 3, 2) - .5)))
r = np.sqrt(across ** 2 + depth ** 2) + .012 * noise(W, H, 14, 40)
k = r * 27; ring = np.floor(k).astype(int); f = k - ring
strength = rng.uniform(.35, 1, 200)[ring % 200]
late = np.clip(f / .8, 0, 1) ** 2.4 * np.clip((1 - f) / .12, 0, 1)                      # slow darkening, sharp edge
fibre = noise(W, H, 24, 512) * .6 + noise(W, H, 60, 1024) * .4
pores = np.clip((noise(W, H, 110, 700) - .74) * 5, 0, 1) * (1 - .6 * late)
v = .985 - .17 * late * strength + .09 * (fibre - .5) - .13 * pores + .07 * (noise(W, H, 3, 5) - .5) + .04 * (noise(W, H, 9, 3) - .5)      # quiet, as on white-washed ash
Image.fromarray((np.clip(v * .97, 0, 1) * 255).astype(np.uint8)).convert("RGB").save(os.path.join(out, "wood.webp"), quality=80, method=6)

# Chalk: the board after a computer engineering class. The upper left stays clean for the title.
W, H = 2048, 1350; im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im)
F = lambda s: ImageFont.truetype(os.path.join(here, "Caveat-Bold.ttf"), s)
def line(*p, w=5):
    """A hand-held line: slightly bent, never perfectly straight."""
    pts = list(zip(p[::2], p[1::2])); path = []
    for (a, b), (c, e) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(c - a, e - b) / 14)); bow = rng.normal(0, 1.6)
        for i in range(n + 1):
            t = i / n; q = math.sin(t * math.pi) * bow; L = math.hypot(c - a, e - b) or 1
            path.append((a + (c - a) * t - (e - b) / L * q + rng.normal(0, .5), b + (e - b) * t + (c - a) / L * q + rng.normal(0, .5)))
    d.line(path, fill=235, width=w, joint="curve")
def curve(fn, n=40, w=5): line(*[c for i in range(n + 1) for c in fn(i / n)], w=w)
def say(x, y, t, s=60, lean=0, tone=235):
    f = F(s); b = f.getbbox(t); q = Image.new("L", (int(b[2]) + 30, int(b[3]) + 30), 0); ImageDraw.Draw(q).text((10, 10), t, font=f, fill=tone); q = q.rotate(lean, expand=True, resample=Image.BICUBIC)
    im.paste(Image.fromarray(np.maximum(np.asarray(im.crop((x, y, x + q.width, y + q.height))), np.asarray(q))), (x, y))
def gate(x, y, kind):
    if kind == "and": line(x + 45, y, x, y, x, y + 80, x + 45, y + 80); curve(lambda t: (x + 45 + 40 * math.sin(t * math.pi), y + 40 - 40 * math.cos(t * math.pi)))
    else:
        curve(lambda t: (x + 18 * math.sin(t * math.pi), y + 80 * t)); curve(lambda t: (x + 88 * math.sin(t * math.pi / 2), y + 40 * (1 - math.cos(t * math.pi / 2)))); curve(lambda t: (x + 88 * math.sin(t * math.pi / 2), y + 80 - 40 * (1 - math.cos(t * math.pi / 2))))
    for h in (20, 60): line(x - 55, y + h, x + (0 if kind == "and" else 14), y + h)
    line(x + 87, y + 40, x + 140, y + 40)
gate(1640, 70, "and"); gate(1640, 210, "or"); line(1780, 110, 1782, 160, 1825, 160); line(1780, 250, 1782, 202, 1825, 202); gate(1828, 142, "or")
for t, x, y0 in (("A", 1545, 50), ("B", 1545, 95), ("C", 1545, 190), ("D", 1545, 235), ("Q", 1972, 140)): say(x, y0, t, 58)
say(1545, 320, "Q = AB + (C + D)", 76, 2)
rows = ["A  B  C  D   Q", "0   0   0   0    0", "0   0   0   1    1", "0   1   0   0    0", "1   1   0   0    1"]
for i, t in enumerate(rows): say(1560, 445 + i * 62, t, 56, .6, 215)
line(1550, 512, 1900, 505, w=4); line(1808, 450, 1802, 760, w=4)
say(1560, 800, "V = I R", 92, 3)
say(70, 840, "1011 0010 = 178", 74, 2, 215)
x, y0 = 95, 1090; line(x, y0, x + 60, y0, x + 73, y0 - 26, x + 98, y0 + 26, x + 123, y0 - 26, x + 148, y0 + 26, x + 163, y0, x + 250, y0); line(x + 250, y0 - 38, x + 250, y0 + 38); line(x + 272, y0 - 38, x + 272, y0 + 38); line(x + 272, y0, x + 360, y0, x + 360, y0 + 130, x, y0 + 130, x, y0)
say(x + 90, y0 - 95, "R", 56); say(x + 240, y0 - 105, "C", 56)
a = np.asarray(im.filter(ImageFilter.GaussianBlur(1)), np.float32) / 255
g = lambda s: np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
grain = (g(.9) - .5) * 3.2 + (noise(W, H, 90, 45) - .5) * .7 + .72                       # chalk skips over the rough board
a = a * np.clip(grain, .12, 1)
a = np.maximum(a, np.asarray(im.filter(ImageFilter.GaussianBlur(7)), np.float32) / 255 * .16)   # powder around the strokes
wipe = np.zeros((H, W), np.uint8)                                                            # eraser sweeps
for _ in range(60):
    cx, cy = rng.uniform(-100, W), rng.uniform(0, H); L = rng.uniform(250, 700); lift = rng.uniform(-70, 70)
    layer = Image.new("L", (W, H), 0); ImageDraw.Draw(layer).line([(cx + L * q, cy + lift * math.sin(q * math.pi)) for q in np.linspace(0, 1, 24)], fill=int(rng.uniform(10, 30)), width=int(rng.uniform(70, 110))); wipe = np.maximum(wipe, np.asarray(layer))
smear = np.asarray(Image.fromarray(wipe).filter(ImageFilter.GaussianBlur(26)), np.float32) / 255 * (.6 + .3 * noise(W, H, 5, 60) + .3 * noise(W, H, 24, 300))
smear = smear + .05 * noise(W, H, 5, 3) * noise(W, H, 60, 30)
Image.fromarray((np.clip(a * .8 + smear * .5, 0, 1) * 255).astype(np.uint8)).save(os.path.join(out, "chalk.webp"), quality=78, method=6)
