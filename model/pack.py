"""Copies a finished bake into the website: python heal.py <bake folder>, then python pack.py <bake folder>. Needs Node for the model compression."""
import os, subprocess, sys
from PIL import Image
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "model")
os.makedirs(out, exist_ok=True)
for n in [f"{g}-{s}" for g in ("case", "board", "desk", "table", "set") for s in ("off", "on", "night")] + ["pcb"]:
    im = Image.open(os.path.join(src, n + ".png")).convert("RGB"); im.save(os.path.join(out, n + ".webp"), quality=88, method=6)
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(os.path.join(out, n + "-small.webp"), quality=86, method=6)
subprocess.run(["npx", "-y", "@gltf-transform/cli@4.5.1", "meshopt", os.path.join(src, "computer.glb"), os.path.join(out, "computer.glb")], check=True)
