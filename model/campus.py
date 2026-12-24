"""Draws the two pictures of the About page as blue holograms: python campus.py (needs numpy, pillow and scipy).

campus/ holds the originals. The building is cut out along its outline; where a tree and some bushes stand in front of it, the wall goes on,
with the window of the bay beside it. The statue keeps its own transparency and the way it faces. Both become light on a clear ground:
the darker the original, the clearer. src/lib/hologram.ts takes its particles from the same pictures.
"""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "about")
OUTLINE = [(210, 36), (409, 119), (409, 131), (593, 201), (592, 211), (576, 206), (573, 167), (581, 160), (672, 201), (671, 211), (672, 233), (760, 267), (769, 263),
           (828, 289), (828, 296), (849, 390), (865, 458), (909, 464), (907, 471), (911, 487), (917, 516), (886, 521), (909, 531), (902, 534), (800, 540), (700, 544), (600, 547), (538, 547),
           (430, 552), (337, 556), (160, 563), (166, 471), (168, 409), (176, 405), (190, 280), (196, 230), (206, 72)]
TREE = [(195, 92), (222, 99), (235, 105), (248, 113), (259, 117), (272, 126), (283, 139), (283, 156), (294, 166), (305, 180), (302, 197), (290, 203), (280, 217), (270, 218), (266, 210), (249, 212), (247, 233),
        (240, 243), (222, 241), (214, 246), (190, 247)]
BUSHES = [[(170, 318), (198, 318), (194, 360), (170, 360)], [(172, 540), (240, 536), (258, 534), (290, 545), (300, 540), (338, 545), (338, 562), (172, 566)], [(882, 510), (918, 510), (918, 523), (882, 523)]]
# The recess with the window, and the ornament below it: in the second bay, and where they are in the first, behind the tree
SAME = [([(318, 165), (396, 192), (397, 232), (318, 211)], [(215, 130), (307, 163), (307, 207), (215, 181)], 5),
        ([(321, 231), (387, 247), (387, 265), (321, 252)], [(220, 204), (297, 224), (297, 245), (220, 229)], 0)]


def area(size, points, soft=0.0, k=1):
    m = Image.new("L", (size[0] * 4, size[1] * 4), 0)
    ImageDraw.Draw(m).polygon([(x * 4 * k, y * 4 * k) for x, y in points], fill=255)
    a = np.asarray(m.resize(size, Image.BOX), float) / 255
    return nd.gaussian_filter(a, soft) if soft else a


def warp(image, source, target):
    """What `image` shows inside `source`, moved to `target`."""
    rows = []
    for (x, y), (u, v) in zip(target, source):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    k = np.linalg.solve(np.array(rows, float), np.array([c for p in source for c in p], float))
    return image.transform(image.size, Image.PERSPECTIVE, k, Image.BICUBIC)


def clean():
    photo = Image.open(os.path.join(HERE, "campus", "mpc-academic-building-960.png")).convert("RGB")
    a = np.asarray(photo, float)
    tree = area(photo.size, TREE, 0.8)[..., None]
    y, x = np.mgrid[0:photo.height, 0:photo.width]
    wall = np.stack([np.full(x.shape, c, float) for c in (226, 199, 168)], -1)
    a = a * (1 - tree) + wall * tree
    for there, here, more in SAME:
        quad = [(here[0][0] - 3, here[0][1] - more), (here[1][0] + 2, here[1][1] - more), (here[2][0] + 2, here[2][1] + more), (here[3][0] - 3, here[3][1] + more)]
        m = (tree * area(photo.size, quad, 1.0)[..., None])
        a = a * (1 - m) + np.asarray(warp(photo, there, here), float) * m
    for bush in BUSHES:
        m = area(photo.size, bush, 1.0)[..., None]
        a = a * (1 - m) + np.array([214, 188, 158.0]) * m
    return Image.fromarray(a.clip(0, 255).astype("uint8")), area(photo.size, OUTLINE)


def ramp(t):
    """The blues of the page, from its ink to its white."""
    stops = [0, 0.3, 0.62, 0.85, 1]
    colours = np.array([[23, 36, 107], [39, 70, 184], [110, 146, 246], [190, 207, 255], [239, 243, 255]], float)
    return np.stack([np.interp(t, stops, colours[:, i]) for i in range(3)], -1)


def hologram(rgb, mask, scale, pad, name, contrast, body, small):
    """`rgb` and `mask` at the size of the original, drawn `scale` times as large with `pad` pixels around for the glow. `body`: how solid it is."""
    box = Image.fromarray((mask * 255).astype("uint8")).getbbox()
    size = (round((box[2] - box[0]) * scale), round((box[3] - box[1]) * scale))
    rgb = np.asarray(rgb.crop(box).resize(size, Image.LANCZOS), float) / 255
    mask = np.asarray(Image.fromarray((mask * 255).astype("uint8")).crop(box).resize(size, Image.LANCZOS), float) / 255
    p = ((pad, pad), (pad, pad))
    light = np.pad(rgb @ [0.3, 0.59, 0.11], p, mode="edge"); mask = np.pad(mask, p)
    inside = mask > 0.5
    low, high = np.percentile(light[inside], [2, 98]); light = ((light - low) / (high - low)).clip(0, 1) ** contrast
    # Lines where the picture changes, and the outline
    fine = nd.gaussian_gradient_magnitude(light, 1.0) * nd.binary_erosion(inside, iterations=3)
    line = (fine / np.percentile(fine[inside], 97)).clip(0, 1) ** 1.3
    border = nd.gaussian_gradient_magnitude(mask, 1.1); border /= border.max()
    line = np.maximum(line * 0.8, border ** 0.8)
    tone = (0.12 + 0.5 * light + 0.62 * line).clip(0, 1)
    alpha = np.maximum(mask * body * (0.4 + 0.6 * light), np.minimum(1, line * np.maximum(mask, border)) * 0.95)
    glow = nd.gaussian_filter(border, pad * 0.3); glow = glow / glow.max() * 0.34 * (1 - mask)
    colour = ramp(tone); out = np.maximum(alpha, glow)
    share = (glow > alpha)[..., None]; colour = np.where(share, [110, 146, 246], colour)
    image = Image.fromarray(np.dstack([colour, out * 255]).clip(0, 255).astype("uint8"), "RGBA")
    for ending, width in (("", image.width), ("-small", small)):
        path = os.path.join(OUT, name + ending + ".webp"); one = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
        one.save(path, quality=80, alpha_quality=80, method=6); print(name + ending, one.size, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    rgb, mask = clean()
    hologram(rgb, mask, 1.4, 34, "building", 1.0, 0.5, 720)
    statue = Image.open(os.path.join(HERE, "campus", "mpc-statue-mirrored.png"))
    hologram(statue.convert("RGB"), np.asarray(statue.split()[3], float) / 255, 1.5, 34, "statue", 0.85, 0.72, 330)
