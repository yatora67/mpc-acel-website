"""Writes small glTF files for the shop, with the lines of a weave kept as lines."""
import json, struct
import numpy as np

def write(path, meshes):
    """A small glTF file. `meshes`: name -> (points, extra attributes, list of (mode, corners))."""
    blob = b""; views = []; access = []; nodes = []; out = []
    def store(a, kind, comp, norm=False, target=None, bounds=False):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4); views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, **({"target": target} if target else {}), **({"byteStride": a.strides[0]} if target == 34962 else {})}); blob += a.tobytes()
        access.append({"bufferView": len(views) - 1, "componentType": comp, "count": len(a), "type": kind, **({"normalized": True} if norm else {}), **({"min": a[:, :3].min(0).tolist(), "max": a[:, :3].max(0).tolist()} if bounds else {})}); return len(access) - 1
    for name, (p, extra, parts) in meshes.items():
        p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); mid = (p.max(0) + p.min(0)) / 2; half = float(np.abs(p - mid).max())    # Y up, like the web
        q = np.zeros((len(p), 4), np.int16); q[:, :3] = np.round((p - mid) / half * 32767); at = {"POSITION": store(q, "VEC3", 5122, True, 34962, True)}; access[-1]["min"], access[-1]["max"] = q[:, :3].min(0).tolist(), q[:, :3].max(0).tolist()
        if "uv" in extra: at["TEXCOORD_0"] = store(np.round(np.stack([extra["uv"][:, 0], 1 - extra["uv"][:, 1]], 1) * 65535).astype(np.uint16), "VEC2", 5123, True, 34962)
        if "normal" in extra:
            n = extra["normal"]; v = np.zeros((len(n), 4), np.int8); v[:, :3] = np.round(np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1) * 127); at["NORMAL"] = store(v, "VEC3", 5120, True, 34962)
        out.append({"name": name, "primitives": [{"attributes": at, "indices": store(i.astype(np.uint16 if len(p) < 65536 else np.uint32), "SCALAR", 5123 if len(p) < 65536 else 5125, target=34963), "mode": m} for m, i in parts]})
        nodes.append({"name": name, "mesh": len(out) - 1, "translation": mid.tolist(), "scale": [half] * 3})
    blob += b"\0" * (-len(blob) % 4)
    head = json.dumps({"asset": {"version": "2.0"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": out, "accessors": access, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    with open(path, "wb") as f: f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
    print("wrote", path, 28 + len(head) + len(blob))
