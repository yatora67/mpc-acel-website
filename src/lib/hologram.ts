import { onTurned, turned } from "./upright";

/**
 * A picture made of blue light that can come apart into fine particles and go back together, for the About page.
 * Everything a frame shows follows from two things, how far it has come apart (`p`) and from where (`c`), so turning round half way
 * is smooth and it always goes back to exactly the same picture. At rest nothing is drawn at all: the last picture simply stays.
 */

/** How far particles may fly beyond the picture, as a share of its height. The canvas is that much larger on each side. */
const ROOM = 0.18;
/** Seconds to come apart, and to go back together. */
const OUT = 1, BACK = 0.85;

const SHARED = `precision highp float; uniform float p; uniform vec2 c; uniform float reach;
float gone(vec2 at) { return clamp((p * 1.55 - distance(at, c) / reach) / 0.55, 0.0, 1.0); }`;
const picture = {
  vertex: `attribute vec2 a; uniform vec2 size; varying vec2 at; void main() { at = a * vec2(size.x, 1.0); gl_Position = vec4((a.x * size.x + ${ROOM}) / (size.x + ${2 * ROOM}) * 2.0 - 1.0, 1.0 - (a.y + ${ROOM}) / ${1 + 2 * ROOM} * 2.0, 0.0, 1.0); }`,
  // It goes in grains, not as a whole, so what is left looks like the particles that leave
  fragment: `${SHARED} uniform sampler2D map; uniform vec2 size; varying vec2 at;
float grain(vec2 v) { return fract(sin(dot(floor(v * 210.0), vec2(127.1, 311.7))) * 43758.5453); }
void main() { float g = gone(at), from = grain(at) * 0.55; gl_FragColor = texture2D(map, at / vec2(size.x, 1.0)) * (1.0 - smoothstep(from, from + 0.35, g)); }`,
};
const dust = {
  vertex: `attribute vec2 a; attribute vec4 r; ${SHARED} uniform vec2 size; uniform float dot, born; varying float light, tone;
void main() {
  float g = gone(a), e = g * (2.0 - g), turn = r.x * 6.2832; vec2 way = a - c; way /= max(length(way), 0.02);
  vec2 at = a + (way * (0.3 + 0.8 * r.y) + vec2(cos(turn), sin(turn)) * (0.25 + 0.6 * r.z)) * e * 0.15;
  tone = r.w; light = born * mix(0.42 * r.w, 0.55 + 0.45 * r.w, smoothstep(0.0, 0.22, g)) * (1.0 - smoothstep(0.35 + 0.35 * r.z, 1.0, g) * (0.7 + 0.22 * r.y));
  light *= (1.0 - smoothstep(0.0, 0.05, at.y - 0.985)) * (1.0 - smoothstep(0.0, 0.05, 0.015 - at.y)); // above and below stand words
  gl_PointSize = dot * (0.75 + r.z * 0.9) * (1.0 + 0.5 * sin(g * 3.1416));
  gl_Position = vec4((at.x + ${ROOM}) / (size.x + ${2 * ROOM}) * 2.0 - 1.0, 1.0 - (at.y + ${ROOM}) / ${1 + 2 * ROOM} * 2.0, 0.0, 1.0);
}`,
  fragment: `precision mediump float; varying float light, tone; void main() { float k = light * smoothstep(0.5, 0.18, distance(gl_PointCoord, vec2(0.5))); gl_FragColor = vec4(mix(vec3(0.43, 0.57, 0.96), vec3(0.94, 0.95, 1.0), tone), 1.0) * k; }`,
};

/** One loop for all of them, and only while something moves. */
const moving = new Set<(dt: number) => boolean>();
let frame = 0, last = 0;
const turn = (t: number) => { frame = 0; if (turned()) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; for (const f of moving) if (!f(dt)) moving.delete(f); frame = moving.size ? requestAnimationFrame(turn) : 0; };
const go = () => { if (moving.size && !frame && !turned()) { last = performance.now(); frame = requestAnimationFrame(turn); } };
const run = (f: (dt: number) => boolean) => { moving.add(f); go(); };
onTurned(go);

/** The points of the picture that shine, always the same ones. */
function sample(image: HTMLImageElement, count: number) {
  const height = 360, width = Math.round(height * image.naturalWidth / image.naturalHeight), canvas = Object.assign(document.createElement("canvas"), { width, height }), c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, width, height); const { data } = c.getImageData(0, 0, width, height);
  let seed = 4711; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const light = (x: number, y: number) => { const i = (Math.min(height - 1, Math.max(0, y | 0)) * width + Math.min(width - 1, Math.max(0, x | 0))) * 4; return (data[i + 3] / 255) * (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255; };
  const points = new Float32Array(count * 6); let n = 0;
  for (let tries = 0; n < count && tries < count * 30; tries++) {
    const x = random() * width, y = random() * height, l = light(x, y);
    if (l < 0.14 || random() > 0.12 + l * 1.1) continue; // more of them where it is bright, so the lines stay readable
    const off = random() < 0.035 ? 0.03 * random() : 0, way = random() * Math.PI * 2; // a few hover just beside it
    points.set([x / height + Math.cos(way) * off, y / height + Math.sin(way) * off, random(), random(), random(), Math.min(1, l * 1.15)], n++ * 6);
  }
  return { points, n };
}

export type Hologram = ReturnType<typeof hologram>;
/** Draws `image` on `canvas`, which lies over it. Throws where there is no WebGL; `lost` is called when it goes away later. Then the picture itself stays. */
export function hologram(canvas: HTMLCanvasElement, image: HTMLImageElement, small: boolean, lost: () => void) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) throw new Error("No WebGL");
  const aspect = image.naturalWidth / image.naturalHeight, side = `${(-ROOM / aspect) * 100}%`, end = `${-ROOM * 100}%`;
  Object.assign(canvas.style, { visibility: "", left: side, top: end, width: `${(1 + (2 * ROOM) / aspect) * 100}%`, height: `${(1 + 2 * ROOM) * 100}%` });
  const program = ({ vertex, fragment }: { vertex: string; fragment: string }, names: string[]) => {
    const one = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(one, s); gl.deleteShader(s); }
    gl.linkProgram(one); if (!gl.getProgramParameter(one, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(one) ?? "Shader");
    return { one, at: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(one, n)])), a: gl.getAttribLocation(one, "a"), r: gl.getAttribLocation(one, "r") };
  };
  const buffer = (data: Float32Array<ArrayBuffer>) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const flat = program(picture, ["p", "c", "reach", "size", "map"]), fine = program(dust, ["p", "c", "reach", "size", "dot", "born"]);
  const { points, n } = sample(image, Math.round((small ? 8000 : 22000) * Math.min(1, aspect * 0.8))), corners = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), all = buffer(points);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let p = 0, to = 0, born = 0, dead = false, seen = true, dot = 1;
  const c = [aspect / 2, 0.5], goal = [aspect / 2, 0.5];
  function draw() {
    const k = p * p * (3 - 2 * p), reach = Math.max(...[[0, 0], [aspect, 0], [0, 1], [aspect, 1]].map(([x, y]) => Math.hypot(x - c[0], y - c[1])));
    gl!.viewport(0, 0, canvas.width, canvas.height); gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
    for (const it of [flat, fine]) {
      gl!.useProgram(it.one); gl!.uniform1f(it.at.p, k); gl!.uniform2f(it.at.c, c[0], c[1]); gl!.uniform1f(it.at.reach, reach); gl!.uniform2f(it.at.size, aspect, 1);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, it === flat ? corners : all); gl!.enableVertexAttribArray(it.a); gl!.vertexAttribPointer(it.a, 2, gl!.FLOAT, false, it === flat ? 0 : 24, 0);
      if (it === flat) { gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4); continue; }
      gl!.enableVertexAttribArray(it.r); gl!.vertexAttribPointer(it.r, 4, gl!.FLOAT, false, 24, 8); gl!.uniform1f(it.at.dot, dot); gl!.uniform1f(it.at.born, born);
      gl!.drawArrays(gl!.POINTS, 0, n); gl!.disableVertexAttribArray(it.r);
    }
  }
  const step = (dt: number) => {
    if (dead || !seen) return false;
    born = Math.min(1, born + dt / 0.8); p = p < to ? Math.min(to, p + dt / OUT) : Math.max(to, p - dt / BACK);
    // While it is apart its middle follows the pointer without haste, so nothing jumps
    const follow = p > 0.001 ? 1 - Math.exp(-dt * 5) : 1; for (const i of [0, 1]) c[i] += (goal[i] - c[i]) * follow;
    draw(); return born < 1 || p !== to || (p > 0 && Math.hypot(goal[0] - c[0], goal[1] - c[1]) > 0.002);
  };
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || dead || turned()) return;
    const ratio = Math.min(devicePixelRatio, small ? 1.75 : 2, Math.max(1, Math.sqrt((small ? 1.1e6 : 2.4e6) / (w * h)))), W = Math.round(w * ratio), H = Math.round(h * ratio);
    if (canvas.width === W && canvas.height === H) return;
    canvas.width = W; canvas.height = H; dot = Math.max(1.4, H * 0.0027); draw(); // in the same moment, or it would be empty for one picture
  }
  const ro = new ResizeObserver(fit), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(step); }), away = (e: Event) => { e.preventDefault(); dead = true; lost(); };
  const upright = onTurned(fit);
  ro.observe(canvas); io.observe(canvas); canvas.addEventListener("webglcontextlost", away); fit(); run(step);
  return {
    /** Where the pointer is on the picture, 0 to 1 each way. */
    aim(x: number, y: number) { goal[0] = x * aspect; goal[1] = y; if (p > 0) run(step); },
    /** Comes apart, or goes back together from wherever it is. */
    part(apart: boolean) { to = +apart; run(step); },
    dispose() { dead = true; canvas.style.visibility = "hidden"; moving.delete(step); upright(); ro.disconnect(); io.disconnect(); canvas.removeEventListener("webglcontextlost", away); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
