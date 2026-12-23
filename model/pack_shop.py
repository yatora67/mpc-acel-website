"""Makes the web files of the showroom from what showroom.py exported: python pack_shop.py [output folder of showroom.py]"""
import os, shutil, sys
from PIL import Image

src = sys.argv[1] if len(sys.argv) > 1 else "out"; to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/shop"); os.makedirs(to, exist_ok=True)
for n in ("room", "floor"):
    im = Image.open(os.path.join(src, f"shop-{n}.png")).convert("RGB")
    im.save(os.path.join(to, f"{n}.webp"), quality=88, method=6); im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(os.path.join(to, f"{n}-small.webp"), quality=86, method=6)
for n in ("showroom", "lanyard"):
    if os.path.exists(p := os.path.join(src, n + ".glb")): shutil.copy(p, to)
if os.path.exists(p := os.path.join(src, "picture-wide.png")): Image.open(p).convert("RGB").save(os.path.join(to, "picture-wide.webp"), quality=82, method=6)
