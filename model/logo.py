"""Traces the emblem as lines for the loading screen: python logo.py (needs numpy, pillow, contourpy). Writes them into ../index.html."""
import os
import numpy as np
from contourpy import contour_generator
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); page = os.path.join(HERE, "..", "index.html")
logo = Image.open(os.path.join(HERE, "..", "public", "logo.webp")).convert("RGBA").resize((768, 768), Image.LANCZOS)
rgba = np.asarray(logo.filter(ImageFilter.GaussianBlur(3))).astype(float); yy, xx = np.mgrid[:768, :768]; far = np.hypot(xx - 383, yy - 382)

def simple(p, e):
    """Leaves out the points that a straight line does not need."""
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b - a; n = np.hypot(*d)
    off = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / n if n > 1e-6 else np.hypot(*(p - a).T)
    k = int(off.argmax())
    return np.array([a, b]) if off[k] < e else np.vstack([simple(p[:k + 1], e)[:-1], simple(p[k:], e)])

def lines(field, level, least, e):
    out = [c for c in contour_generator(z=field).lines(level) if np.abs(np.diff(c, axis=0)).sum() > least]
    return [simple(c, e) for c in sorted(out, key=lambda c: -len(c))]

light = rgba[..., :3] @ (0.3, 0.6, 0.1)
edge = lines(np.pad(rgba[..., 3], 1), 128, 900, 2.2)[:1]                    # the gear
inside = lines(np.where(far < 236, light, 200), 78, 190, 1.7)              # the dark figures
ring = [np.array([[383 + 252 * np.cos(t), 382 + 252 * np.sin(t)] for t in np.linspace(-np.pi / 2, 1.5 * np.pi, 41)])]
shapes = edge + ring + inside
draw = lambda p: "M" + "L".join(f"{x * 100 / 768:.1f} {y * 100 / 768:.1f}" for x, y in p)
svg = f'<svg id="emblem" viewBox="0 0 100 100" aria-hidden="true" style="--n:{len(shapes)}">' + "".join(f'<path pathLength="1" style="--i:{i}" d="{draw(p)}"/>' for i, p in enumerate(shapes)) + "</svg>"
text = open(page, encoding="utf-8").read(); a, b = "<!-- emblem -->", "<!-- /emblem -->"; i, j = text.index(a) + len(a), text.index(b)
open(page, "w", encoding="utf-8").write(text[:i] + svg + text[j:]); print(len(shapes), "lines,", len(svg), "bytes")
