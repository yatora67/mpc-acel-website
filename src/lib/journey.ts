import { Vector3 } from "three";

/**
 * Where the camera goes. Positions are in the model's own units (1 = 10 cm, z up).
 * `tower` spots are measured inside the case, which stands at an angle on the desk.
 */
type Region = [x: number, y: number, w: number, h: number]; // part of the screen the subject fills, 0 to 1
export type Shot = { at: Vector3; from: Vector3; size: [number, number]; wide: Region; tall: Region; dim: number; light: number };

const TURN = -0.34, BASE = [2.55, 0.25];
const swap = (x: number, y: number, z: number) => new Vector3(x, z, -y); // Three.js has y up
const c = Math.cos(TURN), s = Math.sin(TURN);
export const inTower = (x: number, y: number, z: number) => swap(BASE[0] + x * c - y * s, BASE[1] + x * s + y * c, z);
const towerWay = (x: number, y: number, z: number) => swap(x * c - y * s, x * s + y * c, z).normalize();

const FULL: Region = [0, 0, 1, 1], UPPER: Region = [0, 0, 1, 0.6], LEFT: Region = [0.03, 0.12, 0.44, 0.78], RIGHT: Region = [0.53, 0.12, 0.44, 0.78], TOP: Region = [0.04, 0.09, 0.92, 0.42];
const shot = (at: Vector3, from: Vector3, size: [number, number], wide = FULL, tall = TOP, dim = 0, light = 1): Shot => ({ at, from: from.normalize(), size, wide, tall, dim, light });

export const shots = {
  // The first screen follows opening.ts. `desk` and `deskTall` only stand in when it cannot be measured
  desk: shot(swap(-0.75, -0.6, 2.35), swap(-0.1, -1, 0.045), [12.4, 5.6], [0.04, 0.37, 0.92, 0.53]),
  // A phone sees the desk from the side, so the monitor and the system unit fit next to each other
  deskTall: shot(swap(-1.3, -0.3, 2.35), swap(-0.55, -1, 0.09), [11, 5.6], FULL, [0.03, 0.53, 0.94, 0.4]),
  overview: shot(swap(-0.85, -0.6, 2.9), swap(-0.1, -1, 0.045), [12.2, 7], [0.03, 0.08, 0.62, 0.84]),
  overviewTall: shot(swap(-1.3, -0.3, 2.35), swap(-0.55, -1, 0.09), [11, 5.6], FULL, [0.03, 0.12, 0.94, 0.36]),
  power: shot(inTower(1.9, -0.55, 5.15), towerWay(-0.5, -0.9, 0.95), [2.2, 1.5], [0.1, 0.1, 0.8, 0.8], [0.05, 0.2, 0.9, 0.6]),
  monitor: shot(swap(-3.75, 0.28, 2.75), swap(0, -1, 0), [5.84, 3.29], [0.12, 0.1, 0.76, 0.74], [0.06, 0.28, 0.88, 0.32]),
  cable: shot(swap(-0.9, 0, 2.3), swap(-0.05, -1, 0.06), [7.2, 4.6]),
  // On the way between two parts: far enough back to see the light run from one to the other
  toMemory: shot(inTower(-0.3, 0.2, 3.5), towerWay(0.2, -1, 0.06), [2.4, 2]),
  toNetwork: shot(inTower(-0.6, 0.2, 3.2), towerWay(0.12, -1, 0.1), [2.6, 2.2]),
  toAntenna: shot(inTower(-1.9, 0, 4), towerWay(-0.2, -1, 0.3), [3.2, 3]),
  toGraphics: shot(inTower(-1.4, 0, 3.6), towerWay(-0.45, -1, 0.4), [3.4, 3]),
  toStorage: shot(inTower(-1, 0, 2.1), towerWay(-0.05, -1, 0.06), [2.4, 2]),
  toPort: shot(inTower(0.5, 0, 3.6), towerWay(-0.25, -1, 0.22), [4.4, 4.6]),
  cpu: shot(inTower(-0.75, 0.3, 3.5), towerWay(-0.12, -1, 0.06), [2.2, 1.7], UPPER, UPPER, 0.3),
  board: shot(inTower(-0.5, 0.4, 3.4), towerWay(0.05, -1, 0.1), [2.4, 1.9], UPPER, UPPER, 0.5),
  fans: shot(inTower(1.05, 0.4, 3.1), towerWay(0.12, -1, 0.05), [2.4, 1.9], FULL, FULL, 0.5),
  memory: shot(inTower(0.1, 0.32, 3.6), towerWay(0.6, -1, 0.14), [1.25, 1.55], RIGHT, [0.04, 0.09, 0.92, 0.36]),
  memoryEnd: shot(inTower(0.14, 0.3, 3.55), towerWay(0.5, -1, 0.2), [1.2, 1.5], RIGHT, [0.04, 0.09, 0.92, 0.36]),
  network: shot(inTower(-1.42, 0.1, 2.8), towerWay(0.3, -1, 0.3), [0.95, 0.5], [0.04, 0.13, 0.46, 0.6], [0.03, 0.1, 0.94, 0.36], 0, 1.35),
  antenna: shot(inTower(-2.35, 0.3, 5.3), towerWay(-0.5, -1, 0.3), [1.5, 2.9], [0.55, 0.12, 0.4, 0.76], [0.42, 0.1, 0.5, 0.36]),
  graphics: shot(inTower(-0.6, -0.5, 2.3), towerWay(-0.35, -1, 0.42), [3.3, 1.5], [0.02, 0.14, 0.44, 0.72], [0.03, 0.12, 0.94, 0.26], 0, 1.1),
  storage: shot(inTower(-1.26, 0.58, 1.78), towerWay(0.12, -1, 0.02), [1.02, 0.4], [0.4, 0.05, 0.58, 0.4], [0.03, 0.13, 0.94, 0.18], 0, 1.8),
  port: shot(inTower(1.98, -0.25, 5.75), towerWay(-0.85, -0.85, 0.5), [1.7, 1.9], RIGHT, [0.05, 0.1, 0.9, 0.42]),
  // The ending: the whole computer, running
  running: shot(swap(-0.75, -0.6, 2.35), swap(-0.1, -1, 0.045), [12.4, 5.6], [0.28, 0.17, 0.68, 0.43]),
  runningTall: shot(swap(-1.3, -0.3, 2.35), swap(-0.55, -1, 0.09), [11, 5.6], FULL, [0.03, 0.12, 0.94, 0.4]),
} satisfies Record<string, Shot>;

/** The exact point on each part that labels are wired to. */
export const spot: Record<string, Vector3> = {
  about: shots.monitor.at, officers: inTower(-0.88, -0.27, 3.62), work: inTower(0.1, -0.05, 4.15), announcements: inTower(-1.05, 0.22, 2.93),
  connect: inTower(-2.6, 0.33, 5.95), shop: inTower(0.12, -0.77, 2.25), files: inTower(-1.17, 0.25, 1.68), join: inTower(1.98, 0.05, 5.16),
};

export type Name = keyof typeof shots;
/** Section id, how far through it (0 = reaches the top, 1 = leaves), and whether the camera rests there. `onward` lies halfway to the next section. */
export type Stop = { part: string; at: number; shot: Name; tall?: Name; rest?: boolean; onward?: boolean };
export const stops: Stop[] = [
  { part: "top", at: 0, shot: "desk", tall: "deskTall", rest: true },
  { part: "top", at: 0.55, shot: "power", rest: true },
  { part: "top", at: 0.72, shot: "power", rest: true },
  { part: "about", at: 0, shot: "monitor", rest: true },
  { part: "about", at: 1, shot: "monitor", rest: true },
  { part: "inside", at: 0.4, shot: "cable" },
  { part: "inside", at: 1, shot: "cpu", rest: true },
  { part: "officers", at: 0.06, shot: "board" },
  { part: "officers", at: 0.94, shot: "fans" },
  { part: "officers", at: 1, shot: "toMemory", onward: true },
  { part: "work", at: 0, shot: "memory", rest: true },
  { part: "work", at: 1, shot: "memoryEnd", rest: true },
  { part: "work", at: 1, shot: "toNetwork", onward: true },
  { part: "announcements", at: 0, shot: "network", rest: true },
  { part: "announcements", at: 1, shot: "network", rest: true },
  { part: "announcements", at: 1, shot: "toAntenna", onward: true },
  { part: "connect", at: 0, shot: "antenna", rest: true },
  { part: "connect", at: 1, shot: "antenna", rest: true },
  { part: "connect", at: 1, shot: "toGraphics", onward: true },
  { part: "shop", at: 0, shot: "graphics", rest: true },
  { part: "shop", at: 1, shot: "graphics", rest: true },
  { part: "shop", at: 1, shot: "toStorage", onward: true },
  { part: "files", at: 0, shot: "storage", rest: true },
  { part: "files", at: 1, shot: "storage", rest: true },
  { part: "files", at: 1, shot: "toPort", onward: true },
  { part: "join", at: 0, shot: "port", rest: true },
  { part: "join", at: 0.5, shot: "port", rest: true },
  { part: "join", at: 1, shot: "running", tall: "runningTall", rest: true },
];
