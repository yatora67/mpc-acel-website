import * as T from "three";
import type { Sky } from "./sky";

/** One look of the sky: sun light, light in the shade, sky top, sky near the horizon, sun disc, sunbeam strength, exposure. */
type Look = { sun: string; bright: number; shade: string; fill: number; top: string; low: string; disc: string; beam: number; exposure: number };
const NIGHT: Look = { sun: "#a9bcff", bright: 1, shade: "#a9bcff", fill: 1, top: "#050a20", low: "#1b2a5c", disc: "#dfe7ff", beam: 0.35, exposure: 1.75 };
const DAWN: Look = { sun: "#d9b8d8", bright: 0.8, shade: "#8f9dd6", fill: 0.75, top: "#2c3f86", low: "#dc9fb4", disc: "#ffd2c4", beam: 0.4, exposure: 1.2 };
const SUNRISE: Look = { sun: "#ffd0c2", bright: 1.25, shade: "#dcc8e6", fill: 0.85, top: "#7f9ddc", low: "#ffc3b4", disc: "#fff0dc", beam: 1.7, exposure: 1.12 };
const EARLY: Look = { sun: "#ffe0bd", bright: 1.3, shade: "#e3e6f6", fill: 1.02, top: "#3f83dd", low: "#c3def8", disc: "#fff6e2", beam: 1.4, exposure: 1.12 };
const NOON: Look = { sun: "#fff6e6", bright: 1.4, shade: "#e9f1ff", fill: 1.08, top: "#1763cf", low: "#9accf8", disc: "#ffffff", beam: 1, exposure: 1.14 };
const GOLDEN: Look = { sun: "#ffd9a0", bright: 1.25, shade: "#f2dcc6", fill: 0.85, top: "#6f9ed6", low: "#ffd489", disc: "#fff0c0", beam: 2, exposure: 1.08 };
const SUNSET: Look = { sun: "#ffb27c", bright: 1.4, shade: "#dcaeb8", fill: 0.72, top: "#4a4a94", low: "#ff8038", disc: "#ffdc92", beam: 2.4, exposure: 1.1 };
const DUSK: Look = { sun: "#cfa2c0", bright: 0.8, shade: "#9a97d2", fill: 0.8, top: "#16205a", low: "#80507f", disc: "#ffd9bd", beam: 0.5, exposure: 1.3 };

/** Minutes from sunrise (first half) and from sunset (second half). */
const RISE: [number, Look][] = [[-50, NIGHT], [-25, DAWN], [-5, SUNRISE], [25, SUNRISE], [80, EARLY], [170, NOON]];
const SET: [number, Look][] = [[-155, NOON], [-85, GOLDEN], [-45, GOLDEN], [-12, SUNSET], [5, SUNSET], [28, DUSK], [55, NIGHT]];

const colors = ["sun", "shade", "top", "low", "disc"] as const, numbers = ["bright", "fill", "beam", "exposure"] as const;
type Mixed = Record<(typeof colors)[number], T.Color> & Record<(typeof numbers)[number], number>;
const blank = (): Mixed => ({ sun: new T.Color(), shade: new T.Color(), top: new T.Color(), low: new T.Color(), disc: new T.Color(), bright: 1, fill: 1, beam: 1, exposure: 1 });

function lookAt(sky: Sky, out: Mixed) {
  const early = sky.minute < (sky.rise + sky.set) / 2, keys = early ? RISE : SET, t = sky.minute - (early ? sky.rise : sky.set);
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [a, from] = keys[i], [b, to] = keys[i + 1], k = T.MathUtils.smoothstep(t, a, b), c = new T.Color();
  for (const n of colors) out[n].set(from[n]).lerp(c.set(to[n]), k);
  for (const n of numbers) out[n] = T.MathUtils.lerp(from[n], to[n], k);
  return out;
}

const noise = `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float value(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float puffs(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * value(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }`;

/** Water at a point as (x, y) inside the drop, -1 to 1, and how much of it is there. Drops rest and dry, or run down leaving beads. */
const drops = `
  vec3 bead(vec2 q, float r) { q.y *= q.y > 0.0 ? 0.78 : 1.0; float a = length(q) / r; return vec3(q / r, smoothstep(1.0, 0.8, a)); }
  vec3 resting(vec2 p, float size, float many) {
    vec2 g = p * size, id = floor(g), q = fract(g) - 0.5; float h = hash(id), k = hash(id + 5.3), life = fract(k * 13.7 + time * (0.02 + 0.03 * h));
    float r = mix(0.05, 0.2, k * k * k) * smoothstep(0.0, 0.05, life) + 0.001; q -= (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.55;
    q += 0.016 * sin(q.yx * 23.0 + h * 40.0);
    vec3 b = bead(q, r); b.z *= step(h, wet * many) * smoothstep(1.0, 0.85, life); return b;
  }
  vec3 running(vec2 p, float size, float many) {
    vec2 g = vec2(p.x * size, p.y * size * 0.2); float lane = floor(g.x), h = hash(vec2(lane, 4.0)); g.y += h * 9.0 + time * (0.08 + 0.13 * h);
    float row = floor(g.y), k = hash(vec2(lane, row)), y = fract(g.y); if (k > wet * many) return vec3(0.0);
    float x = fract(g.x) - 0.5 - 0.16 * sin(p.y * 8.0 + h * 20.0) - (k - 0.3) * 0.25;
    vec3 head = bead(vec2(x, (y - 0.12) * 5.0), 0.13 + 0.05 * h), tail = bead(vec2(x + 0.02 * sin(y * 70.0), (fract(y * 11.0) - 0.5) * 0.45), 0.075 * (1.0 - y));
    tail.z *= step(0.17, y) * step(y, 0.9); return head.z > tail.z ? head : tail;
  }
  vec3 water(vec2 p, float many) {
    vec3 a = resting(p, 11.0, many), b = resting(p + 3.7, 24.0, many * 1.2), c = running(p, 9.0, many);
    a = b.z > a.z ? b : a; return c.z > a.z ? c : a;
  }`;

/** The world outside the classroom window, the light it sends in, and rain on the glass. */
export function atmosphere() {
  const now = blank(), goal = blank(), grey = new T.Color(), cool = new T.Color();
  const u = {
    time: { value: 0 }, wet: { value: 0 }, cloud: { value: 0 }, night: { value: 0 }, flash: { value: 0 }, height: { value: 0.5 }, side: { value: 0.5 },
    top: { value: new T.Color() }, low: { value: new T.Color() }, disc: { value: new T.Color() }, sun: { value: new T.Color(1, 1, 1) }, shade: { value: new T.Color(1, 1, 1) },
  };
  const pane = new T.ShaderMaterial({
    uniforms: u, toneMapped: false,
    vertexShader: "varying vec3 vRoom; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vRoom = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `uniform float time, wet, cloud, night, flash, height, side; uniform vec3 top, low, disc; varying vec3 vRoom;
      ${noise} ${drops}
      vec3 outside(vec2 p) {
        float up = max(0.0, p.y - 0.24);
        vec3 c = mix(low, top, smoothstep(0.0, 0.5, up));
        vec2 at = vec2(side, height); float away = length((p - at) * vec2(1.0, 1.35)), clear = 1.0 - smoothstep(0.35, 0.95, cloud);
        // Sun or moon with its glow
        float glow = exp(-away * 5.0) * mix(0.55, 0.12, night) + exp(-away * 17.0) * mix(1.4, 0.3, night);
        c += disc * (glow + smoothstep(0.0, 0.006, mix(0.04, 0.034, night) - length(p - at)) * mix(7.0, 1.1 - 0.6 * smoothstep(0.4, 0.65, puffs((p - at) * 42.0)), night)) * clear;
        vec2 s = p * 46.0; float star = hash(floor(s)); c += step(0.9, star) * star * 0.7 * smoothstep(0.16, 0.0, length(fract(s) - 0.5)) * night * clear * (0.8 + 0.5 * sin(time + star * 90.0)) * smoothstep(0.1, 0.3, up);
        // Two layers of moving clouds, lit from the side of the sun
        vec2 q = vec2(p.x * 4.6, p.y * 9.0) + vec2(time * 0.03 + 2.4, 0.7);
        float n = puffs(q), m = puffs(q * 0.6 + vec2(time * 0.008, 9.0)), edge = mix(0.5, 0.2, cloud) + 0.09 * night;
        float thick = smoothstep(edge, edge + 0.24, n), lit = clamp((n - puffs(q + vec2(0.12, 0.26))) * 3.2 + 0.55, 0.0, 1.0);
        vec3 white = mix(mix(low, disc, 0.6), vec3(0.62, 0.68, 0.78), cloud * (1.0 - night)) * mix(1.0, 0.16, night), base = mix(mix(top, low, 0.55) * 0.8, vec3(0.3, 0.35, 0.44) * mix(1.0, 0.12, night), cloud);
        vec3 puff = mix(base, white, lit) * (1.0 - 0.58 * wet);
        c = mix(c, puff, max(thick * 0.94, smoothstep(0.75, 1.0, cloud) * (0.6 + 0.4 * m)));
        c += vec3(0.62, 0.7, 1.0) * flash * (0.35 + 1.5 * thick * m);
        // Hills, then rooftops, fading into the air
        vec3 air = mix(low, vec3(0.5, 0.56, 0.65) * mix(1.0, 0.1, night), cloud * 0.8) * (1.0 - 0.5 * wet);
        float dusk = mix(1.0, 0.12, night), ridge;
        for (int i = 0; i < 2; i++) { // far mountains, then nearer wooded hills with mist at their feet
          float f = float(i); ridge = 0.3 - 0.055 * f + (0.11 - 0.03 * f) * puffs(vec2(p.x * (3.0 + 3.0 * f) + 3.0 + f * 5.0, 1.0)) - 0.03 + 0.008 * f * value(vec2(p.x * 90.0, 3.0));
          vec3 slope = mix(vec3(0.13, 0.22, 0.4), vec3(0.07, 0.13, 0.2), f) * dusk * (0.75 + 0.5 * puffs(p * vec2(16.0, 26.0) + f)) + disc * 0.05 * (1.0 - cloud) * smoothstep(0.5, 0.0, abs(p.x - side)) * (1.0 - night);
          c = mix(c, mix(air, slope, (0.38 + 0.3 * f) * smoothstep(0.1, 0.27, p.y)), smoothstep(0.004, -0.004, p.y - ridge));
        }
        for (int i = 0; i < 2; i++) {
          float f = float(i), wide = 21.0 - f * 8.0, col = floor(p.x * wide + f * 0.37), roof = 0.19 - f * 0.05 + 0.1 * pow(hash(vec2(col, f + 2.0)), 2.0);
          float inside = step(p.y, roof); float tone = hash(vec2(col, f + 8.0)); vec3 wall = mix(air, mix(vec3(0.1, 0.14, 0.24), vec3(0.5, 0.53, 0.6), tone * tone) * mix(1.0, 0.1, night) * (0.7 + 0.5 * fract(p.x * wide + f * 0.37)), (0.42 + f * 0.3) * smoothstep(-0.06, 0.16, p.y));
          vec2 w = vec2(fract(p.x * wide + f * 0.37) * 4.0, p.y * 58.0); vec2 cell = floor(w);
          float window = step(0.45, fract(w.x)) * step(0.5, fract(w.y)) * step(0.8, hash(cell + col * 7.0 + f)) * step(0.3, w.x) * step(w.x, 3.9);
          wall += window * mix(vec3(0.05), vec3(1.6, 1.1, 0.6), smoothstep(0.35, 0.8, night) + 0.25 * wet * (1.0 - night)); c = mix(c, wall, inside);
        }
        // Falling rain, near and far
        for (int i = 0; i < 3; i++) {
          float f = float(i), k = 74.0 - f * 20.0; vec2 r = vec2(p.x + p.y * 0.1, p.y); float lane = floor(r.x * k), h = hash(vec2(lane, f));
          float y = fract(r.y * (1.5 - 0.3 * f) + time * (2.0 + 0.7 * f + h) + h * 11.0), thin = smoothstep(0.5, 0.12, abs(fract(r.x * k) - 0.5));
          c += (0.2 + 0.1 * f) * mix(vec3(0.8, 0.88, 1.0), vec3(0.09, 0.13, 0.24), night) * thin * smoothstep(0.0, 0.05, y) * smoothstep(0.36, 0.05, y) * step(h, 0.25 + 0.75 * wet) * wet;
        }
        return mix(c, air, wet * 0.3);
      }
      void main() {
        vec2 p = vec2((vRoom.x - 5.6) / 13.3, (vRoom.y - 1.2) / 13.3); vec3 c;
        if (wet > 0.01) {
          vec3 d = water(p * 2.0, 0.8); vec3 seen = outside(p - d.xy * d.z * 0.16);
          c = seen * (1.0 - d.z * (0.1 + 0.4 * smoothstep(0.55, 1.0, length(d.xy)) - 0.35 * smoothstep(0.2, -0.8, d.y)));
        } else c = outside(p);
        gl_FragColor = vec4(c * mix(0.8, 1.0, night), 0.0); // alpha 0 asks the lens blur to stay gentle here
      }`,
  });

  // Rain on the lens: drops that show the room upside down. No rain gets inside the case
  const lens = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { time: u.time, wet: u.wet, night: u.night, room: { value: null as T.Texture | null }, ratio: { value: 1.6 }, open: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform float time, wet, night, ratio, open; uniform sampler2D room; varying vec2 vUv;
      ${noise} ${drops}
      void main() {
        vec2 p = vec2(vUv.x * ratio, vUv.y); vec2 far = abs(vUv - 0.5) * 2.0;
        vec3 d = water(p, mix(0.16, 0.55, smoothstep(0.35, 1.0, max(far.x, far.y)))); if (d.z < 0.01) discard;
        float rim = length(d.xy);
        vec3 c = texture2D(room, clamp(vUv - d.xy * vec2(0.2, 0.3) * (0.6 + 0.4 * rim), 0.01, 0.99)).rgb;
        c *= 1.0 - 0.45 * smoothstep(0.55, 1.0, rim) + 0.25 * smoothstep(0.1, -0.9, d.y);
        c += smoothstep(0.24, 0.1, length(d.xy - vec2(-0.32, 0.42))) * mix(0.55, 0.2, night);
        gl_FragColor = vec4(c, d.z * 0.8 * open);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  lens.frustumCulled = false; lens.renderOrder = 99; lens.visible = false;

  let first = true;
  return {
    u, pane, lens, look: now,
    /** Moves smoothly towards the given sky. `ease` is how much of the way to go this frame (1 = at once). */
    update(sky: Sky, clock: number, ease: number, flash: number, night: number, view: T.Texture, ratio: number, open: number) {
      const k = first ? 1 : ease; first = false;
      lookAt(sky, goal);
      const clouds = Math.max(sky.cloud, sky.rain ? 0.98 : 0);
      // Clouds take the colour and the direct light away; a little of the evening stays in them.
      const cover = T.MathUtils.smoothstep(clouds, 0.45, 1), bright = goal.sun.r * 0.3 + goal.sun.g * 0.5 + goal.sun.b * 0.2, day = 1 - sky.night;
      const dim = 1 - cover * (0.06 + 0.42 * sky.rain + (sky.storm ? 0.14 : 0)) * day;
      goal.sun.lerp(cool.set("#c0cce0").multiplyScalar(bright * 1.15), cover * 0.85); goal.shade.lerp(cool.set("#c0cce0").multiplyScalar(1 + 0.45 * day), cover * 0.85);
      goal.low.lerp(grey.set("#a9b4c4").multiplyScalar((0.12 + 0.88 * day) * (1 - (sky.storm ? 0.7 : 0.5) * sky.rain)), cover * 0.8); goal.top.lerp(grey.set("#78869c").multiplyScalar(0.06 + 0.94 * day), cover * 0.85);
      goal.bright *= dim; goal.fill *= dim; goal.beam *= 1 - 0.95 * cover;
      for (const n of colors) now[n].lerp(goal[n], k);
      for (const n of numbers) now[n] += (goal[n] - now[n]) * k;
      u.time.value = clock; u.flash.value = flash; u.night.value = night;
      u.wet.value += (sky.rain - u.wet.value) * k; u.cloud.value += (clouds - u.cloud.value) * k;
      u.top.value.copy(now.top); u.low.value.copy(now.low); u.disc.value.copy(now.disc);
      u.sun.value.copy(now.sun).multiplyScalar(now.bright); u.shade.value.copy(now.shade).multiplyScalar(now.fill);
      const part = (sky.minute - sky.rise) / (sky.set - sky.rise), up = part > -0.04 && part < 1.04;
      u.height.value = up ? 0.27 + 0.36 * Math.max(0, Math.sin(Math.PI * part)) ** 0.7 : 0.6; u.side.value = up ? 0.3 + 0.2 * part : 0.42;
      lens.visible = u.wet.value > 0.02 && open > 0.01; lens.material.uniforms.open.value = open; lens.material.uniforms.room.value = view; lens.material.uniforms.ratio.value = ratio;
    },
  };
}
