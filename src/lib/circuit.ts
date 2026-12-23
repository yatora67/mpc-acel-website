import * as T from "three";

/**
 * The lines between the graphics card and the showroom. On the card they are its circuit, seen from so close that they
 * fill the screen; in the showroom the very same lines are the tracks along its floor, walls and ceiling. Both scenes
 * draw them from this file, at the same place and moment, so one can hand over to the other without a cut.
 */

/** The dark both scenes show behind the lines at the moment of handing over. Also the page's own background. */
export const DARK = "#0d1640";
/** The room, in metres: half its width, its height, the far wall and the entrance. As in model/showroom.py */
export const ROOM = { half: 4.6, high: 4.5, back: -4.2, door: 15 };

type Track = { flat: [number, number][]; room: [number, number, number][]; glow: number };

/** On the flat side 1 is half the height of the screen, and the chip sits in the middle. */
function tracks(): Track[] {
  let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const all: Track[] = [], { half, high, back, door } = ROOM;
  const sides: [count: number, reach: number, flat: (along: number, across: number) => [number, number], room: (depth: number, u: number) => [number, number, number]][] = [
    [13, 1.5, (a, c) => [c, -a], (z, u) => [u * half, 0.012, z]],
    [11, 1.5, (a, c) => [c, a], (z, u) => [u * half, high - 0.015, z]],
    [8, 2.9, (a, c) => [-a, c], (z, u) => [-half + 0.015, high / 2 + (u * high) / 2, z]],
    [8, 9, (a, c) => [a, c], (z, u) => [half - 0.015, high / 2 + (u * high) / 2, z]], // these run on to the light on the card
  ];
  for (const [count, reach, flat, room] of sides) for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) / count) * 2 - 1, near = u * 0.25, far = u * (0.72 + 0.12 * random()), turn = 0.36 + 0.34 * random() * (1 - Math.abs(u)) + 0.16 * Math.abs(u), jog = Math.abs(far - near);
    const from = back + 0.1 + 2.2 * random(), bend = from + 1.2 + 4.5 * random(), wide = u * 0.94, narrow = u * 0.5, slant = Math.abs(wide - narrow) * half;
    all.push({
      flat: [flat(0.3, near), flat(turn, near), flat(turn + jog, far), flat(reach, far)],
      room: [room(from, narrow), room(bend, narrow), room(bend + slant, wide), room(door + 2, wide)],
      glow: random() < 0.3 ? 1 : 0.5,
    });
  }
  // The outline of the chip is the lit frame on the far wall
  for (const [r, x, y0, y1, z] of [[0.3, 2.47, 0.43, 3.97, back + 0.32], [0.21, 2.2, 0.7, 3.7, back + 0.33]] as const) {
    const f: [number, number][] = [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]];
    all.push({ flat: f, room: f.map(([a, b]) => [Math.sign(a) * x, b < 0 ? y0 : y1, z]), glow: r > 0.25 ? 1 : 0.35 });
  }
  return all;
}

export type Circuit = ReturnType<typeof circuit>;

/** `solid` is for the room, where things can stand in front of the lines. */
export function circuit(solid: boolean) {
  const a: number[] = [], b: number[] = [], c: number[] = [], d: number[] = [], info: number[] = [];
  tracks().forEach(({ flat, room, glow }, n) => {
    let long = 0;
    for (let i = 1; i < flat.length; i++) {
      const next = long + Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]);
      a.push(...flat[i - 1]); b.push(...flat[i]); c.push(...room[i - 1]); d.push(...room[i]); info.push(long, next, (n * 0.618) % 1, glow); long = next;
    }
  });
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const put = (name: string, list: number[], size: number) => g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list), size));
  put("flatA", a, 2); put("flatB", b, 2); put("roomA", c, 3); put("roomB", d, 3); put("info", info, 4);
  const u = {
    /** Where the flat side lies: right and up are half a screen long. */
    plane: { value: new T.Matrix4() },
    /** 0 = the circuit of the card, 1 = the tracks of the room. */ morph: { value: 0 },
    /** The lines appear from the light on the card inwards. */ wipe: { value: 1 },
    opacity: { value: 1 }, time: { value: 0 }, screen: { value: new T.Vector2(1, 1) }, thin: { value: 1 },
  };
  const m = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: solid, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec2 flatA, flatB; attribute vec3 roomA, roomB; attribute vec4 info;
      uniform mat4 plane; uniform float morph, wipe, thin; uniform vec2 screen; varying float along, side, shown; varying vec2 look;
      void main() {
        float m = smoothstep(info.z * 0.35, 0.65 + info.z * 0.35, morph), size = length(plane[1].xyz);
        vec4 a = projectionMatrix * viewMatrix * vec4(mix((plane * vec4(flatA, 0.0, 1.0)).xyz, roomA, m), 1.0), b = projectionMatrix * viewMatrix * vec4(mix((plane * vec4(flatB, 0.0, 1.0)).xyz, roomB, m), 1.0);
        look = info.zw; side = position.y; along = mix(info.x, info.y, position.x); shown = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        float n = 0.02; if (a.w < n && b.w < n) return;
        if (a.w < n) a = mix(a, b, (n - a.w) / (b.w - a.w)); else if (b.w < n) b = mix(b, a, (n - b.w) / (a.w - b.w));
        vec2 way = (b.xy / b.w - a.xy / a.w) * screen; way = length(way) > 0.001 ? normalize(way) : vec2(1.0, 0.0);
        vec4 p = mix(a, b, position.x); float real = mix(0.006 * size, 0.012, m) * projectionMatrix[1][1] / p.w * screen.y * 0.5, wide = clamp(real, 0.6 * thin, 2.2 * thin);
        p.xy += (vec2(-way.y, way.x) * position.y + way * (position.x * 2.0 - 1.0) * 0.5) * (wide + thin) * 2.0 / screen * p.w;
        shown = min(1.0, real / (0.6 * thin)) * smoothstep(0.0, 0.6, mix(flatA.x, flatB.x, position.x) - mix(9.5, -4.0, wipe));
        gl_Position = p;
      }`,
    fragmentShader: `uniform float time, opacity; varying float along, side, shown; varying vec2 look;
      void main() {
        float beat = fract(along * 0.42 - time * 0.38 + look.x), head = pow(beat, 14.0);
        vec3 c = mix(vec3(0.27, 0.42, 0.98), vec3(0.79, 0.86, 1.0), head) * (0.55 * look.y + 1.1 * head);
        gl_FragColor = vec4(c, opacity * shown * (1.0 - smoothstep(0.35, 1.0, abs(side))));
      }`,
  });
  const lines = new T.Mesh(g, m); lines.frustumCulled = false; lines.renderOrder = 20;
  return {
    lines, u,
    size(w: number, h: number, ratio: number, unit: number) { u.screen.value.set(w * ratio, h * ratio); u.thin.value = ratio * unit; },
    dispose() { g.dispose(); m.dispose(); },
  };
}
