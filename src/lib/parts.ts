import * as T from "three";
import { inTower } from "./journey";
import { route, type SectionId } from "./sections";

/** The computer's touchable parts: a box around each one, measured inside the case (or on the desk). */
type Part = { id: string; label: string; box: T.Box3; go?: SectionId | "power"; desk?: boolean };
const box = (x: number, y: number, z: number, w: number, d: number, h: number) => new T.Box3(new T.Vector3(x - w / 2, y - d / 2, z - h / 2), new T.Vector3(x + w / 2, y + d / 2, z + h / 2));
const PARTS: Part[] = [
  { id: "power", label: "Power on", box: box(1.9, -0.55, 5.24, 0.42, 0.42, 0.3), go: "power" },
  { id: "port", label: "USB port: Join", box: box(1.98, 0.05, 5.6, 0.45, 0.95, 1), go: "join" },
  { id: "pump", label: "Processor: Officers", box: box(-0.88, 0.2, 3.62, 1.3, 0.95, 1.4), go: "officers" },
  { id: "memory", label: "Memory: What we do", box: box(0.08, 0.3, 3.6, 0.72, 0.75, 1.7), go: "work" },
  { id: "network", label: "Network card: News", box: box(-1.36, 0.25, 2.92, 1, 0.8, 0.62), go: "announcements" },
  { id: "antenna", label: "Wi-Fi antenna: Connect", box: box(-2.55, 0.42, 5.45, 0.55, 0.5, 2.3), go: "connect" },
  { id: "drive", label: "Storage drive: Files", box: box(-1.28, 0.5, 1.72, 1.15, 0.5, 0.5), go: "files" },
  { id: "graphics", label: "Graphics card: Shop", box: box(-0.6, -0.1, 2.3, 3, 1.3, 0.5), go: "shop" },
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
  const found = (p: Part) => {
    const centre = p.box.getCenter(new T.Vector3());
    centre.y = p.box.min.y - 0.25; // just in front of it
    return { id: p.id, label: p.label, go: p.go, at: centre.applyMatrix4(p.desk ? desk : tower) };
  };
  const find = (clientX: number, clientY: number) => {
    const { fullWidth: w, fullHeight: h } = camera.view!; // the picture, which reaches behind the bars of a phone browser
    caster.setFromCamera(mouse.set((clientX / w) * 2 - 1, 1 - (clientY / h) * 2), camera);
    let best: Part | undefined, near = Infinity;
    const check = (p: Part) => {
      ray.copy(caster.ray).applyMatrix4(p.desk ? toDesk : toTower);
      if (!ray.intersectBox(p.box, hit)) return;
      const d = hit.distanceTo(ray.origin);
      if (!p.desk && p.id !== "port" && p.id !== "power" && p.id !== "antenna" && p.id !== "case" && ray.origin.z > 5.2) {
        const t = (5.2 - ray.origin.z) / ray.direction.z, x = ray.origin.x + ray.direction.x * t, y = ray.origin.y + ray.direction.y * t;
        if (t > 0 && t < d && Math.abs(x) < 2.25 && Math.abs(y) < 1.15) return;
      }
      if (d < near) { near = d; best = p; }
    };
    PARTS.forEach(check);
    if (!best) check(CASE);
    return best && found(best);
  };
  return Object.assign(find, { part: (id: string) => found(PARTS.find((p) => p.id === id)!) });
}

/** The light that travels through the computer: scrolling carries it from the monitor to every part in turn. */
export function traveller(scene: T.Scene) {
  const P = (x: number, z: number) => inTower(x, -0.1, z), M = (x: number, y: number, z: number) => new T.Vector3(x, z, -y);
  // One leg for each step of `route`
  const legs = [
    [M(-3.75, -0.1, 1.05), M(-3.75, -0.1, 0.14), M(-0.35, -0.6, 0.14), inTower(-2.2, -1.12, 0.3), inTower(-2.2, -1.12, 3.6), P(-0.88, 3.6)],
    [P(-0.88, 3.6), P(0.08, 3.6)],
    [P(0.08, 3.6), P(0.08, 3.05), P(-0.7, 3.05), P(-0.7, 2.92), P(-1.36, 2.92)],
    [P(-1.36, 2.92), inTower(-2.4, 0.42, 2.92), inTower(-2.45, 0.42, 4.43), inTower(-2.6, 0.33, 5.95)],
    [inTower(-2.6, 0.33, 5.95), inTower(-2.45, 0.42, 4.43), inTower(-2.4, 0.42, 2.27), P(-0.6, 2.27)],
    [P(-0.6, 2.27), P(-1.75, 2.27), P(-1.75, 1.78), P(-1.26, 1.78)],
    [P(-1.26, 1.78), P(0.75, 1.78), P(0.75, 4.95), P(1.98, 4.95), P(1.98, 5.2)],
  ].map((r) => { const c = new T.CurvePath<T.Vector3>(); for (let i = 1; i < r.length; i++) c.add(new T.LineCurve3(r[i - 1], r[i])); return c; }), long = legs.map((l) => l.getLength());
  if (legs.length !== route.length - 1) throw new Error("The light needs one leg between every two parts of the route");
  const n = 60, at = new Float32Array(n * 3), shade = new Float32Array(n * 3), geometry = new T.BufferGeometry(), p = new T.Vector3();
  for (let i = 0; i < n; i++) shade.fill((1 - i / n) ** 2, i * 3, i * 3 + 3);
  geometry.setAttribute("position", new T.BufferAttribute(at, 3)); geometry.setAttribute("color", new T.BufferAttribute(shade, 3));
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, "#fff"); f.addColorStop(0.25, "rgba(201,211,251,.9)"); f.addColorStop(1, "rgba(60,100,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(c), material = new T.PointsMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending });
  const points = new T.Points(geometry, material); points.frustumCulled = false; scene.add(points);
  return {
    /** `where` counts along `route`: 0 is its first part, 1.5 is halfway from the second to the third. */
    update(where: number, strength: number, distance: number) {
      points.visible = strength > 0.02; material.opacity = strength; material.size = distance * 0.04;
      if (!points.visible) return;
      const step = 0.016 / long[Math.min(legs.length - 1, Math.max(0, Math.ceil(where) - 1))];
      for (let i = 0; i < n; i++) {
        const w = T.MathUtils.clamp(where - i * step, 0, legs.length - 0.0001), leg = Math.floor(w);
        legs[leg].getPointAt(w - leg, p); at.set([p.x, p.y, p.z], i * 3);
      }
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() { map.dispose(); },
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
  geometry.setAttribute("position", new T.BufferAttribute(at, 3)); const shade = new Float32Array(n * 3).fill(1); geometry.setAttribute("color", new T.BufferAttribute(shade, 3));
  const needs: SectionId[] = ["work", "work", "announcements", "files", "shop"]; // the part each road leads to
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!, f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  f.addColorStop(0, "#fff"); f.addColorStop(0.35, "rgba(190,208,255,.8)"); f.addColorStop(1, "rgba(120,150,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 32, 32);
  const map = new T.CanvasTexture(c), material = new T.PointsMaterial({ size: 0.055, map, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const points = new T.Points(geometry, material); points.frustumCulled = false; scene.add(points);
  return {
    /** Light only runs towards parts that are already working. */
    update(seconds: number, on: number, awake: Set<SectionId>) {
      points.visible = on > 0.02; material.opacity = on;
      if (!points.visible) return;
      for (let i = 0; i < n; i++) {
        const road = roads[i % roads.length], group = Math.floor(i / roads.length / 3) * 0.47, tail = Math.floor(i / roads.length) % 3 * 0.035;
        road.getPointAt((seconds * 0.32 + group + (i % roads.length) * 0.21 + 1 - tail) % 1, p); at.set([p.x, p.y, p.z], i * 3); shade.fill(awake.has(needs[i % roads.length]) ? 1 : 0, i * 3, i * 3 + 3);
      }
      geometry.attributes.color.needsUpdate = true; geometry.attributes.position.needsUpdate = true;
    },
    dispose() { map.dispose(); },
  };
}
