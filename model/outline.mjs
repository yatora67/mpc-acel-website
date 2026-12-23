/**
 * Writes the first screen into index.html: node model/outline.mjs
 * Its words come from src/App.tsx. The computer in lines is drawn there at runtime, for the real size of the screen, with the
 * points below and the camera rule of src/lib/opening.ts, which the live scene uses too. So the 3D computer appears on its lines.
 * Run it again when those words, that rule or the size of the computer change. `npm run build` runs it with --check, which only compares.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOV, PIECES, opening, project, readRoom, unit } from "../src/lib/opening.ts";

const TURN = -0.34, c = Math.cos(TURN), s = Math.sin(TURN);
const desk = (x, y, z) => [x, z, -y], tower = (x, y, z) => desk(2.55 + x * c - y * s, 0.25 + x * s + y * c, z);
const short = (v) => +v.toFixed(3);
const line = (f, ...points) => JSON.stringify(points.map((p) => f(...p).map(short)));
const loop = (f, first, ...points) => line(f, first, ...points, first);
// Circles lie on a plane of the case, so their middle and radius are enough
const round = (x, y, z, r) => `round(${tower(x, y, z).map(short)},${r})`;
const circle = (x, y, z, r) => Array.from({ length: 29 }, (_, i) => { const a = (i / 14) * Math.PI, b = r * Math.cos(a); return [x + b * ACROSS[0], y + r * Math.sin(a), z + b * ACROSS[1]]; });
const L = -2.25, R = 2.25, F = -1.15, K = 1.15, B = 0.14, T = 5.2, MY = 0.28;
const shapes = [
  loop(desk, [-6.75, MY, 1.02], [-0.75, MY, 1.02], [-0.75, MY, 4.48], [-6.75, MY, 4.48]), loop(desk, [-6.67, MY, 1.11], [-0.83, MY, 1.11], [-0.83, MY, 4.39], [-6.67, MY, 4.39]),
  line(desk, [-4.05, MY + 0.2, 1.02], [-4.05, MY + 0.2, 0.05]), line(desk, [-3.45, MY + 0.2, 1.02], [-3.45, MY + 0.2, 0.05]), loop(desk, [-4.8, MY - 0.5, 0.03], [-2.7, MY - 0.5, 0.03], [-2.7, MY + 0.7, 0.03], [-4.8, MY + 0.7, 0.03]),
  loop(desk, [-6.1, -3.1, 0.2], [-1.8, -3.1, 0.2], [-1.8, -1.6, 0.3], [-6.1, -1.6, 0.3]), line(desk, [-6.1, -2.6, 0.24], [-1.8, -2.6, 0.24]), line(desk, [-6.1, -2.1, 0.27], [-1.8, -2.1, 0.27]),
  loop(tower, [L, F, B], [R, F, B], [R, F, T], [L, F, T]), line(tower, [R, F, B], [R, K, B], [R, K, T], [R, F, T]), line(tower, [L, F, T], [L, K, T], [R, K, T]),
  line(tower, [L + 0.1, F, 1.4], [R - 0.1, F, 1.4]), loop(tower, [L + 0.1, F, 0.3], [R - 0.1, F, 0.3], [R - 0.1, F, T - 0.1], [L + 0.1, F, T - 0.1]),
  round(1.42, 0.44, 4.28, 0.56), round(1.42, 0.44, 3.06, 0.56), round(1.42, 0.44, 1.84, 0.56),
  round(1.42, 0.44, 4.28, 0.17), round(1.42, 0.44, 3.06, 0.17), round(1.42, 0.44, 1.84, 0.17),
  round(-0.88, 0.2, 3.62, 0.44), loop(tower, [-2.1, -0.75, 2.14], [0.9, -0.75, 2.14], [0.9, -0.75, 2.42], [-2.1, -0.75, 2.42]),
  ...[-0.13, 0.03, 0.19, 0.35].map((x) => line(tower, [x, 0, 2.95], [x, 0, 4.25])),
  line(tower, [L - 0.15, 0.42, 4.43], [L - 0.2, 0.42, 4.5], [L - 0.41, 0.42, 6.5]), // the antenna
];

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
// Node reads the types in opening.ts as blanks; without them and the comments its functions are plain JavaScript
const plain = (f) => f.toString().replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*/g, " ").replace(/\s+/g, " ").replace(/ (?=[,;)])/g, "");
const code = [`const FOV = ${FOV}, PIECES = ${JSON.stringify(PIECES)};`, plain(project), plain(unit), plain(opening), plain(readRoom),
  `const ACROSS = [${short(c)}, ${short(-s)}], round = ${plain(circle)};`, `const lines = [${shapes}];`].map((part) => `        ${part}`).join("\n");
new Function(code); // stops here when the text does not make sense
const words = read("src/App.tsx").match(/<section id="top"[\s\S]*?<\/section>/)[0].replace('className="start"', 'class="start live"').replace(/className=/g, "class=").replace(/>\s+</g, "><");

const page = read("index.html"), put = (text, from, to, what) => {
  const a = text.indexOf(from) + from.length, b = text.indexOf(to, a);
  if (a < from.length || b < 0) throw new Error(`index.html has no place for ${from}`);
  return text.slice(0, a) + what + text.slice(b);
};
const next = put(put(page, "<!-- first screen -->", "<!-- /first screen -->", `<main>${words}</main>`), "/* outline */", "/* /outline */", `\n${code}\n        `);
if (!process.argv.includes("--check")) writeFileSync(new URL("../index.html", import.meta.url), next);
else if (next !== page) { console.error("The loading screen in index.html is out of date. Run: node model/outline.mjs"); process.exit(1); }
