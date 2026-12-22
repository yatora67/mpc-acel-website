import * as T from "three";
import { inTower } from "./journey";

/** The computer's touchable parts: a box around each one, measured inside the case (or on the desk). */
type Part = { id: string; label: string; box: T.Box3; go?: string; desk?: boolean };
const box = (x: number, y: number, z: number, w: number, d: number, h: number) => new T.Box3(new T.Vector3(x - w / 2, y - d / 2, z - h / 2), new T.Vector3(x + w / 2, y + d / 2, z + h / 2));
const PARTS: Part[] = [
  { id: "power", label: "Power on", box: box(1.9, -0.55, 5.24, 0.42, 0.42, 0.3), go: "power" },
  { id: "port", label: "USB port: Join", box: box(1.98, 0.05, 5.6, 0.45, 0.95, 1), go: "join" },
  { id: "pump", label: "Processor: Officers", box: box(-0.88, 0.2, 3.62, 1.3, 0.95, 1.4), go: "officers" },
  { id: "memory", label: "Memory: Work", box: box(0.08, 0.3, 3.6, 0.72, 0.75, 1.7), go: "work" },
  { id: "network", label: "Network card: News", box: box(-1.36, 0.25, 2.92, 1, 0.8, 0.62), go: "announcements" },
  { id: "drive", label: "Storage drive: Files", box: box(-1.28, 0.5, 1.72, 1.15, 0.5, 0.5), go: "files" },
  { id: "graphics", label: "Speed up the fans", box: box(-0.6, -0.1, 2.3, 3, 1.3, 0.5) },
  { id: "fans", label: "Speed up the fans", box: box(1.42, 0.5, 3.06, 1.2, 0.5, 3.6) },
  { id: "monitor", label: "Monitor: About", box: box(-3.75, 0.35, 2.75, 6.05, 0.3, 3.52), go: "about", desk: true },
  { id: "keyboard", label: "Keyboard: About", box: box(-3.95, -2.35, 0.16, 4.3, 1.55, 0.36), go: "about", desk: true },
  { id: "mouse", label: "Mouse: Officers", box: box(-1.15, -2.4, 0.18, 0.75, 1.1, 0.42), go: "officers", desk: true },
];
const CASE: Part = { id: "case", label: "Look inside: Officers", box: box(0, 0, 2.67, 4.5, 2.3, 5.06), go: "officers" };

/** Finds the part under the pointer, and keeps parts inside the case hidden behind its top. */
export function finder(camera: T.PerspectiveCamera) {
  const basis = (f: typeof inTower) => new T.Matrix4().makeBasis(f(1, 0, 0).sub(f(0, 0, 0)), f(0, 1, 0).sub(f(0, 0, 0)), f(0, 0, 1).sub(f(0, 0, 0))).setPosition(f(0, 0, 0));
  const tower = basis(inTower), desk = new T.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
  const toTower = tower.clone().invert(), toDesk = desk.clone().invert(), caster = new T.Raycaster(), ray = new T.Ray(), hit = new T.Vector3(), mouse = new T.Vector2();
  return (clientX: number, clientY: number) => {
    caster.setFromCamera(mouse.set((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2), camera);
    let best: Part | undefined, near = Infinity;
    const check = (p: Part) => {
      ray.copy(caster.ray).applyMatrix4(p.desk ? toDesk : toTower);
      if (!ray.intersectBox(p.box, hit)) return;
      const d = hit.distanceTo(ray.origin);
      if (!p.desk && p.id !== "port" && p.id !== "power" && p.id !== "case" && ray.origin.z > 5.2) {
        const t = (5.2 - ray.origin.z) / ray.direction.z, x = ray.origin.x + ray.direction.x * t, y = ray.origin.y + ray.direction.y * t;
        if (t > 0 && t < d && Math.abs(x) < 2.25 && Math.abs(y) < 1.15) return;
      }
      if (d < near) { near = d; best = p; }
    };
    PARTS.forEach(check);
    if (!best) check(CASE);
    if (!best) return;
    const centre = best.box.getCenter(new T.Vector3());
    centre.y = best.box.min.y - 0.25; // just in front of it
    return { id: best.id, label: best.label, go: best.go, at: centre.applyMatrix4(best.desk ? desk : tower) };
  };
}

/** Small lights running along the board between processor, memory, network card and storage. */
export function dataFlow(scene: T.Scene, small: boolean) {
  const roads = ([
    [[-0.42, 3.78], [-0.1, 3.78], [0.02, 3.9]], [[0.02, 3.4], [-0.1, 3.3], [-0.42, 3.3]],
    [[-1.0, 3.08], [-1.0, 2.96], [-1.16, 2.86]], [[-0.7, 3.08], [-0.7, 2.7], [-0.86, 2.5], [-0.86, 1.86], [-0.94, 1.74]],
    [[-1.5, 2.6], [-1.72, 2.4], [-1.72, 1.9], [-1.6, 1.78]],
  ] as [number, number][][]).map((r) => { const c = new T.CurvePath<T.Vector3>(); for (let i = 1; i < r.length; i++) c.add(new T.LineCurve3(inTower(r[i - 1][0], 0.62, r[i - 1][1]), inTower(r[i][0], 0.62, r[i][1]))); return c; });
  const n = small ? 30 : 60, at = new Float32Array(n * 3), geometry = new T.BufferGeometry(), p = new T.Vector3();
  geometry.setAttribute("position", new T.BufferAttribute(at, 3));
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!, f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  f.addColorStop(0, "#fff"); f.addColorStop(0.35, "rgba(190,208,255,.8)"); f.addColorStop(1, "rgba(120,150,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 32, 32);
  const map = new T.CanvasTexture(c), material = new T.PointsMaterial({ size: 0.055, map, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const points = new T.Points(geometry, material); points.frustumCulled = false; scene.add(points);
  return {
    update(seconds: number, on: number) {
      points.visible = on > 0.02; material.opacity = on;
      if (!points.visible) return;
      for (let i = 0; i < n; i++) {
        const road = roads[i % roads.length], group = Math.floor(i / roads.length / 3) * 0.47, tail = Math.floor(i / roads.length) % 3 * 0.035;
        road.getPointAt((seconds * 0.32 + group + (i % roads.length) * 0.21 + 1 - tail) % 1, p); at.set([p.x, p.y, p.z], i * 3);
      }
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() { map.dispose(); },
  };
}
