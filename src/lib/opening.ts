/**
 * The opening view: where the camera stands on the first screen. The loading outline (index.html, made by
 * model/outline.mjs) and the live scene (machine.ts) both ask these functions, so the lines lie where the computer appears.
 * Every function here is copied into index.html as text. They may use each other and FOV, PIECES, but nothing else.
 */
export type Point = [x: number, y: number, z: number];
type Box = { left: number; right: number; top: number; bottom: number };
/** The first screen in CSS pixels. `unit` is what one of them is worth beside the text, `height` is the whole canvas, `seen` the part no browser bar ever covers. */
export type Room = { unit: number; width: number; height: number; seen: number; bar: number; textRight: number; titleBottom: number; buttonRight: number; textBottom: number; safe: number };
/** `from` points from `at` to the camera. `x`, `y`: how far `at` lies from the middle of the canvas, in pixels. */
export type Opening = { at: Point; from: Point; distance: number; x: number; y: number };

export const FOV = 30;
/** What has to fit, in the scene's own units (y up, the visitor on the side of +z): the outer points of each piece. */
export const PIECES: Record<"monitor" | "tower" | "front" | "edge", Point[]> = {
  monitor: [[-6.75, 1.02, -0.28], [-0.75, 1.02, -0.28], [-0.75, 4.55, -0.28], [-6.75, 4.55, -0.28], [-4.8, 0, 0.22], [-2.7, 0, 0.22]],
  // The case stands turned on the desk; the last point is the tip of the antenna
  tower: [[0.045, 0, 0.084], [4.288, 0, 1.584], [5.055, 0, -0.584], [0.812, 0, -2.085], [0.045, 5.25, 0.084], [4.288, 5.25, 1.584], [5.055, 5.25, -0.584], [0.812, 5.25, -2.085], [0.183, 6.5, -1.533]],
  // Keyboard and mouse
  front: [[-6.1, 0.1, 3.12], [-1.8, 0.1, 3.12], [-6.1, 0.3, 1.58], [-0.75, 0.1, 2.95]],
  // The front edge of the table, which only has to be there, not to fit from side to side
  edge: [[-6.1, -0.3, 4.3], [2, -0.3, 4.3]],
};

/** Puts points of the scene on the screen, in pixels from the middle of the canvas (y down). */
export function project(points: Point[], view: { at: Point; from: Point; distance: number }, height: number): [x: number, y: number][] {
  const f = view.from, n = Math.hypot(f[2], f[0]), rx = f[2] / n, rz = -f[0] / n; // right, level with the floor
  const ux = f[1] * rz, uy = f[2] * rx - f[0] * rz, uz = -f[1] * rx, zoom = height / 2 / Math.tan((FOV * Math.PI) / 360);
  return points.map((p) => {
    const a = p[0] - view.at[0], b = p[1] - view.at[1], c = p[2] - view.at[2], k = zoom / (view.distance - (a * f[0] + b * f[1] + c * f[2]));
    return [(a * rx + c * rz) * k, -(a * ux + b * uy + c * uz) * k];
  });
}

/** The text is larger in a large window and smaller in a tiny one (`html` in src/styles.css), and a browser's zoom changes the size of the window. This is a pixel of the 16 pixel design at the size the text has now: distances and sizes in code are given in it. */
export function unit() { return parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; }

/** The closest view that keeps the computer whole, clear of the words, the section track and the edges. */
export function opening(room: Room): Opening {
  const { unit, width, height, seen, bar, textRight, titleBottom, buttonRight, textBottom, safe } = room;
  const smooth = (v: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // A narrow screen looks from further aside, so the monitor and the case stand closer together
  const wide = smooth(width / seen, 0.8, 1.5), aside = -0.56 + 0.3 * wide, up = 0.1 + 0.03 * wide, long = Math.hypot(aside, up, 1);
  const at: Point = [-1.1, 2.3, 0.3], from: Point = [aside / long, up / long, 1 / long];
  const gap = Math.max(14 * unit, seen * 0.03), side = width * (width < seen ? 0.035 : 0.04), track = width < seen ? 42 * unit : Math.max(44 * unit, width * 0.05);
  const area = { left: side, right: width - track, top: bar, bottom: seen - Math.max(safe, seen * 0.025) };
  const bound = (points: Point[], distance: number): Box => {
    const flat = project(points, { at, from, distance }, height), xs = flat.map((q) => q[0]), ys = flat.map((q) => q[1]);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  /** Where the picture may lie at this distance, or nothing when it does not fit. */
  const place = (distance: number, beside: boolean, edge: boolean): { x: number; y: number } | undefined => {
    const pieces = [PIECES.monitor, PIECES.tower, PIECES.front].map((q) => bound(q, distance)), low = edge ? bound(PIECES.edge, distance).bottom : 0;
    const left = Math.min(...pieces.map((b) => b.left)), right = Math.max(...pieces.map((b) => b.right)), top = Math.min(...pieces.map((b) => b.top)), bottom = Math.max(low, ...pieces.map((b) => b.bottom));
    const from_ = beside ? Math.max(area.left, textRight + gap) : area.left, spare = area.right - from_ - (right - left);
    if (spare < 0) return;
    const x = from_ - left + spare * (0.5 + 0.1 * wide);
    // Only what stands below the words has to stay under them. The case may rise beside Power on, up to the heading.
    const highest = Math.max(area.top - top, ...(beside ? [] : pieces.filter((b) => b.left + x < textRight + gap).map((b) => (b === pieces[1] && b.left + x > buttonRight + gap ? titleBottom : textBottom) + gap - b.top))), lowest = area.bottom - bottom;
    if (highest > lowest) return;
    return { x, y: highest + (lowest - highest) * (0.08 + 0.52 * wide) };
  };
  const nearest = (beside: boolean, edge: boolean) => {
    let near = 9, far = 600;
    if (!place(far, beside, edge)) return far;
    for (let i = 0; i < 30; i++) { const mid = Math.sqrt(near * far); if (place(mid, beside, edge)) far = mid; else near = mid; }
    return far;
  };
  /** The front edge of the table may cost a little size, not more. */
  const best = (beside: boolean) => { const whole = nearest(beside, false); return Math.max(whole, Math.min(nearest(beside, true), whole * 1.2)); };
  // In a wide window the computer stands beside the words, also when that makes it a little smaller; in an upright one below them
  const under = best(false), next = best(true), beside = next < under * (0.94 + 0.32 * wide), distance = beside ? next : under;
  const spot = place(distance, beside, true) ?? place(distance, beside, false) ?? { x: 0, y: seen * 0.7 };
  return { at, from, distance, x: spot.x - width / 2, y: spot.y - height / 2 };
}

/** Measures the first screen. Works before and after React has started, and wherever the page is scrolled to. */
export function readRoom(): Room | undefined {
  const title = document.querySelector<HTMLElement>("#top h1"), button = document.querySelector<HTMLElement>("#top .on-button"), hold = document.querySelector<HTMLElement>("#top .hold");
  if (!title || !hold) return;
  const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:0;left:0;right:0;visibility:hidden;pointer-events:none;height:100vh;height:100lvh;padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box";
  document.body.append(probe);
  const width = probe.clientWidth, height = probe.offsetHeight, safe = parseFloat(getComputedStyle(probe).paddingBottom) || 0; probe.style.height = "100svh"; const seen = probe.offsetHeight; probe.remove();
  // Offsets ignore the small shift with which the words arrive. The width of the lines is that of the longest one.
  const lines = document.createRange(); lines.selectNodeContents(title);
  const textRight = title.offsetLeft + Math.max(lines.getBoundingClientRect().width, button?.offsetWidth ?? 0), last = button?.offsetHeight ? button : title, end = (el: HTMLElement) => el.offsetTop + el.offsetHeight;
  return { unit: unit(), width, height, seen, bar: parseFloat(getComputedStyle(hold).paddingTop) || 0, textRight, titleBottom: end(title), buttonRight: last.offsetLeft + (last === button ? last.offsetWidth : 0), textBottom: end(last), safe };
}
