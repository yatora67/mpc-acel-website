"""Packs what holidays.py made for the web: python pack_holidays.py [output folder of holidays.py]"""
import os, subprocess, sys

src = sys.argv[1] if len(sys.argv) > 1 else "out"; to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/model/holidays"); os.makedirs(to, exist_ok=True)
for n in ("newyear", "valentines", "graduation", "independence", "school", "halloween", "christmas"):
    if os.path.exists(p := os.path.join(src, n + ".glb")): subprocess.run(["npx", "-y", "@gltf-transform/cli@4.5.1", "meshopt", p, os.path.join(to, n + ".glb")], check=True, stdout=subprocess.DEVNULL)
