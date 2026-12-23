/**
 * Draws the line picture of the loading screen in index.html: node model/outline.mjs
 * It looks through the same cameras as src/lib/journey.ts, so the 3D computer appears exactly on its lines.
 * Run it again when the desk shots or the size of the computer change.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "three";

const TURN = -0.34, c = Math.cos(TURN), s = Math.sin(TURN);
const desk = (x, y, z) => new Vector3(x, z, -y), tower = (x, y, z) => desk(2.55 + x * c - y * s, 0.25 + x * s + y * c, z);
// The two opening shots: aim, direction, width and height of the subject, and the camera's distance on a usual screen
const views = {
  wide: { at: desk(-0.75, -0.6, 2.35), from: desk(-0.1, -1, 0.045), size: [12.4, 5.6], far: 19.7 },
  tall: { at: desk(-1.3, -0.3, 2.35), from: desk(-0.55, -1, 0.09), size: [11, 5.6], far: 47 },
};
const line = (f, ...points) => points.map((p) => f(...p));
const loop = (f, ...points) => [...line(f, ...points), "Z"];
const round = (f, x, y, z, r, n = 28) => [...Array.from({ length: n }, (_, i) => f(x + r * Math.cos((i / n) * 2 * Math.PI), y, z + r * Math.sin((i / n) * 2 * Math.PI))), "Z"];
const L = -2.25, R = 2.25, F = -1.15, K = 1.15, B = 0.14, T = 5.2, MY = 0.28;
const shapes = [
  loop(desk, [-6.75, MY, 1.02], [-0.75, MY, 1.02], [-0.75, MY, 4.48], [-6.75, MY, 4.48]), loop(desk, [-6.67, MY, 1.11], [-0.83, MY, 1.11], [-0.83, MY, 4.39], [-6.67, MY, 4.39]),
  line(desk, [-4.05, MY + 0.2, 1.02], [-4.05, MY + 0.2, 0.05]), line(desk, [-3.45, MY + 0.2, 1.02], [-3.45, MY + 0.2, 0.05]), loop(desk, [-4.8, MY - 0.5, 0.03], [-2.7, MY - 0.5, 0.03], [-2.7, MY + 0.7, 0.03], [-4.8, MY + 0.7, 0.03]),
  loop(desk, [-6.1, -3.1, 0.2], [-1.8, -3.1, 0.2], [-1.8, -1.6, 0.3], [-6.1, -1.6, 0.3]), line(desk, [-6.1, -2.6, 0.24], [-1.8, -2.6, 0.24]), line(desk, [-6.1, -2.1, 0.27], [-1.8, -2.1, 0.27]),
  loop(tower, [L, F, B], [R, F, B], [R, F, T], [L, F, T]), line(tower, [R, F, B], [R, K, B], [R, K, T], [R, F, T]), line(tower, [L, F, T], [L, K, T], [R, K, T]),
  line(tower, [L + 0.1, F, 1.4], [R - 0.1, F, 1.4]), loop(tower, [L + 0.1, F, 0.3], [R - 0.1, F, 0.3], [R - 0.1, F, T - 0.1], [L + 0.1, F, T - 0.1]),
  round(tower, 1.42, 0.44, 4.28, 0.56), round(tower, 1.42, 0.44, 3.06, 0.56), round(tower, 1.42, 0.44, 1.84, 0.56),
  round(tower, 1.42, 0.44, 4.28, 0.17, 14), round(tower, 1.42, 0.44, 3.06, 0.17, 14), round(tower, 1.42, 0.44, 1.84, 0.17, 14),
  round(tower, -0.88, 0.2, 3.62, 0.44), loop(tower, [-2.1, -0.75, 2.14], [0.9, -0.75, 2.14], [0.9, -0.75, 2.42], [-2.1, -0.75, 2.42]),
  ...[-0.13, 0.03, 0.19, 0.35].map((x) => line(tower, [x, 0, 2.95], [x, 0, 4.25])),
  line(tower, [L - 0.15, 0.42, 4.43], [L - 0.2, 0.42, 4.5], [L - 0.41, 0.42, 6.5]), // the antenna
];

function draw({ at, from, size: [w, h], far }) {
  const camera = new PerspectiveCamera(30, 1, 0.05, 200), v = new Vector3(), unit = 100;
  camera.position.copy(at).addScaledVector(from.normalize(), far); camera.lookAt(at); camera.updateMatrixWorld();
  const flat = (p) => { v.copy(p).applyMatrix4(camera.matrixWorldInverse); return `${Math.round((v.x * far) / -v.z * unit)} ${Math.round((-v.y * far) / -v.z * unit)}`; };
  const paths = shapes.map((shape, i) => `<path pathLength="1" style="--i:${i}" d="M${shape.map((p) => (p === "Z" ? "Z" : flat(p))).join("L").replace("LZ", "Z")}"/>`);
  return `viewBox="${(-w / 2) * unit} ${(-h / 2) * unit} ${w * unit} ${h * unit}">${paths.join("")}`;
}
const file = new URL("../index.html", import.meta.url), page = readFileSync(file, "utf8");
const next = page.replace(/(<!-- outline -->)[\s\S]*?(<!-- \/outline -->)/, `$1\n      ${Object.entries(views).map(([name, view]) => `<svg class="${name}" aria-hidden="true" style="--n:${shapes.length}" ${draw(view)}</svg>`).join("\n      ")}\n      $2`);
if (next === page && !page.includes("<!-- outline -->")) throw new Error("index.html has no place for the outline");
writeFileSync(file, next);
