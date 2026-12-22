import * as T from "three";
import type { Sky } from "./sky";

/** One look of the sky: sun light, light in the shade, sky top, sky near the horizon, sun disc, sunbeam strength, exposure. */
type Look = { sun: string; bright: number; shade: string; fill: number; top: string; low: string; disc: string; beam: number; exposure: number };
const NIGHT: Look = { sun: "#a9bcff", bright: 1, shade: "#a9bcff", fill: 1, top: "#050a20", low: "#1b2a5c", disc: "#dfe7ff", beam: 0.35, exposure: 1.42 };
const DAWN: Look = { sun: "#d9b8d8", bright: 0.8, shade: "#8f9dd6", fill: 0.75, top: "#2c3f86", low: "#dc9fb4", disc: "#ffd2c4", beam: 0.4, exposure: 1.2 };
const SUNRISE: Look = { sun: "#ffb3a0", bright: 1.25, shade: "#cfb4d6", fill: 0.85, top: "#7f9ddc", low: "#ffc3b4", disc: "#fff0dc", beam: 1.7, exposure: 1.12 };
const EARLY: Look = { sun: "#ffe0bd", bright: 1.15, shade: "#dfe2f2", fill: 0.95, top: "#5c97e6", low: "#dcebfb", disc: "#fff6e2", beam: 1.4, exposure: 1.12 };
const NOON: Look = { sun: "#fff7ea", bright: 1.12, shade: "#e9f1ff", fill: 1.05, top: "#2f7fe0", low: "#b9dcfb", disc: "#ffffff", beam: 1, exposure: 1.14 };
const GOLDEN: Look = { sun: "#ffbe6b", bright: 1.25, shade: "#ecc9a8", fill: 0.85, top: "#6f9ed6", low: "#ffd489", disc: "#fff0c0", beam: 2, exposure: 1.08 };
const SUNSET: Look = { sun: "#ff7e3d", bright: 1.3, shade: "#c98a92", fill: 0.72, top: "#4a4a94", low: "#ff8038", disc: "#ffdc92", beam: 2.4, exposure: 1.1 };
const DUSK: Look = { sun: "#c07fa6", bright: 0.8, shade: "#7a76bd", fill: 0.8, top: "#16205a", low: "#c4617c", disc: "#ff9a70", beam: 0.5, exposure: 1.3 };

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

/** Height of the water at a point: resting drops that come and go, and drops that run down leaving a trail. */
const drops = `
  float resting(vec2 p, float size) {
    vec2 g = p * size, id = floor(g), q = fract(g) - 0.5; float h = hash(id), life = fract(h * 13.7 + time * (0.02 + 0.03 * h));
    float r = 0.1 + 0.26 * h * h; q -= (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * (0.9 - 2.0 * r); q.y *= 0.88;
    return smoothstep(r, 0.0, length(q)) * step(h, wet * 0.75) * smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.8, life);
  }
  float running(vec2 p, float size) {
    vec2 g = p * vec2(size, size * 0.2); float lane = floor(g.x), h = hash(vec2(lane, 4.0)); g.y += h * 9.0 + time * (0.1 + 0.16 * h);
    float row = floor(g.y), k = hash(vec2(lane, row)), y = fract(g.y); if (k > wet * 0.6) return 0.0;
    float x = fract(g.x) - 0.5 - 0.22 * sin(p.y * 7.0 + h * 20.0) * (1.0 - h) - (k - 0.3) * 0.3;
    float head = smoothstep(0.24, 0.0, length(vec2(x, (y - 0.2) * 4.4)));
    float beads = smoothstep(0.1, 0.0, length(vec2(x, (fract(y * 9.0) - 0.5) * 0.55))) * smoothstep(0.2, 0.3, y) * smoothstep(0.95, 0.4, y);
    return max(head, beads * 0.7);
  }
  float water(vec2 p) { return max(max(resting(p, 9.0), resting(p + 3.7, 19.0) * 0.6), running(p, 6.0)); }`;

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
        vec3 c = mix(low, top, smoothstep(0.0, 0.75, up));
        vec2 at = vec2(side, height); float away = length((p - at) * vec2(1.0, 1.35)), clear = 1.0 - smoothstep(0.35, 0.95, cloud);
        // Sun or moon with its glow
        float glow = exp(-away * 5.0) * mix(1.1, 0.3, night) + exp(-away * 17.0) * mix(2.0, 0.55, night);
        c += disc * (glow + smoothstep(0.062, 0.052, away) * mix(7.0, 3.0, night)) * clear;
        vec2 s = p * 34.0; float star = hash(floor(s)); c += step(0.93, star) * smoothstep(0.22, 0.0, length(fract(s) - 0.5)) * night * clear * (0.8 + 0.5 * sin(time + star * 90.0)) * smoothstep(0.1, 0.3, up);
        // Two layers of moving clouds, lit from the side of the sun
        vec2 q = vec2(p.x * 2.6, p.y * 5.2) + vec2(time * 0.018, 0.0);
        float n = puffs(q), m = puffs(q * 0.6 + vec2(time * 0.008, 9.0)), edge = mix(0.66, 0.2, cloud);
        float thick = smoothstep(edge, edge + 0.24, n), lit = clamp((n - puffs(q + vec2(0.16, 0.2))) * 3.2 + 0.55, 0.0, 1.0);
        vec3 white = mix(mix(low, disc, 0.6), vec3(0.62, 0.68, 0.78), cloud * (1.0 - night)) * mix(1.0, 0.16, night), base = mix(mix(top, low, 0.55) * 0.8, vec3(0.3, 0.35, 0.44) * mix(1.0, 0.12, night), cloud);
        vec3 puff = mix(base, white, lit) * (1.0 - 0.42 * wet);
        c = mix(c, puff, max(thick * 0.94, smoothstep(0.75, 1.0, cloud) * (0.72 + 0.28 * m)));
        c += vec3(0.62, 0.7, 1.0) * flash * (0.35 + 1.5 * thick * m);
        // Hills, then rooftops, fading into the air
        vec3 air = mix(low, vec3(0.5, 0.56, 0.65) * mix(1.0, 0.1, night), cloud * 0.8) * (1.0 - 0.3 * wet);
        float hills = 0.27 + 0.13 * puffs(vec2(p.x * 2.4 + 3.0, 1.0)); c = mix(c, mix(air, vec3(0.16, 0.24, 0.4) * mix(1.0, 0.12, night), 0.42), smoothstep(0.006, -0.006, p.y - hills));
        for (int i = 0; i < 2; i++) {
          float f = float(i), wide = 15.0 - f * 5.0, col = floor(p.x * wide + f * 0.37), roof = 0.2 - f * 0.05 + 0.13 * pow(hash(vec2(col, f + 2.0)), 2.0);
          float inside = step(p.y, roof); vec3 wall = mix(air, vec3(0.13, 0.18, 0.31) * mix(1.0, 0.14, night), 0.5 + f * 0.28);
          vec2 w = vec2(fract(p.x * wide + f * 0.37) * 4.0, p.y * 58.0); vec2 cell = floor(w);
          float window = step(0.22, fract(w.x)) * step(0.4, fract(w.y)) * step(0.5, hash(cell + col * 7.0 + f)) * step(0.3, w.x) * step(w.x, 3.9);
          wall += window * mix(vec3(0.05), vec3(1.5, 1.02, 0.52), smoothstep(0.35, 0.8, night) + 0.25 * wet * (1.0 - night)); c = mix(c, wall, inside);
        }
        // Falling rain, near and far
        for (int i = 0; i < 3; i++) {
          float f = float(i), k = 34.0 - f * 10.0; vec2 r = vec2(p.x + p.y * 0.1, p.y); float lane = floor(r.x * k), h = hash(vec2(lane, f));
          float y = fract(r.y * (1.5 - 0.3 * f) + time * (2.0 + 0.7 * f + h) + h * 11.0), thin = smoothstep(0.5, 0.12, abs(fract(r.x * k) - 0.5));
          c += (0.16 + 0.1 * f) * mix(vec3(0.8, 0.88, 1.0), vec3(0.3, 0.4, 0.7), night) * thin * smoothstep(0.0, 0.05, y) * smoothstep(0.36, 0.05, y) * step(h, 0.25 + 0.75 * wet) * wet;
        }
        return mix(c, air, wet * 0.3);
      }
      void main() {
        vec2 p = vec2((vRoom.x - 5.6) / 13.3, (vRoom.y - 1.2) / 13.3); vec3 c;
        if (wet > 0.01) {
          vec2 e = vec2(0.004, 0.0), g = p * 1.5; float h = water(g); vec2 bend = vec2(water(g + e.xy) - h, water(g + e.yx) - h) / e.x * 0.02;
          c = outside(p - bend) * (1.0 + 0.5 * dot(bend, vec2(-1.0, 2.0))) + h * h * 0.12 * (1.0 - night);
        } else c = outside(p);
        gl_FragColor = vec4(c, 0.0); // alpha 0 asks the lens blur to stay gentle here
      }`,
  });

  // Rain on the lens: drops that show the room upside down, over every part of the computer
  const lens = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { time: u.time, wet: u.wet, night: u.night, room: { value: null as T.Texture | null }, ratio: { value: 1.6 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform float time, wet, night, ratio; uniform sampler2D room; varying vec2 vUv;
      ${noise} ${drops}
      void main() {
        vec2 p = vec2(vUv.x * ratio, vUv.y) * 0.8; float h = water(p); if (h < 0.02) discard;
        vec2 e = vec2(0.003, 0.0), n = vec2(water(p + e.xy) - h, water(p + e.yx) - h) / e.x * 0.05;
        vec3 c = texture2D(room, clamp(vUv - n * vec2(0.35, 0.5), 0.02, 0.98)).rgb;
        c = c * (0.86 + 0.5 * dot(n, vec2(0.3, -0.8))) + pow(clamp(dot(normalize(vec3(-n * 1.6, 0.6)), normalize(vec3(-0.45, 0.65, 0.62))), 0.0, 1.0), 26.0) * mix(0.8, 0.3, night);
        gl_FragColor = vec4(c, smoothstep(0.03, 0.22, h) * 0.85);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  lens.frustumCulled = false; lens.renderOrder = 99; lens.visible = false;

  let first = true;
  return {
    u, pane, lens, look: now,
    /** Moves smoothly towards the given sky. `ease` is how much of the way to go this frame (1 = at once). */
    update(sky: Sky, clock: number, ease: number, flash: number, night: number, view: T.Texture, ratio: number) {
      const k = first ? 1 : ease; first = false;
      lookAt(sky, goal);
      // Clouds take the colour and the direct light away; a little of the evening stays in them.
      const cover = T.MathUtils.smoothstep(sky.cloud, 0.45, 1), bright = goal.sun.r * 0.3 + goal.sun.g * 0.5 + goal.sun.b * 0.2, day = 1 - sky.night;
      const dim = 1 - cover * (0.18 + 0.34 * sky.rain) * day;
      goal.sun.lerp(cool.set("#b9c7dd").multiplyScalar(bright), cover * 0.85); goal.shade.lerp(cool.set("#b4c3dc").multiplyScalar(0.95), cover * 0.85);
      goal.low.lerp(grey.set("#a9b4c4").multiplyScalar(0.12 + 0.88 * day), cover * 0.8); goal.top.lerp(grey.set("#78869c").multiplyScalar(0.06 + 0.94 * day), cover * 0.85);
      goal.bright *= dim; goal.fill *= dim; goal.beam *= 1 - 0.95 * cover;
      for (const n of colors) now[n].lerp(goal[n], k);
      for (const n of numbers) now[n] += (goal[n] - now[n]) * k;
      u.time.value = clock; u.flash.value = flash; u.night.value = night;
      u.wet.value += (sky.rain - u.wet.value) * k; u.cloud.value += (sky.cloud - u.cloud.value) * k;
      u.top.value.copy(now.top); u.low.value.copy(now.low); u.disc.value.copy(now.disc);
      u.sun.value.copy(now.sun).multiplyScalar(now.bright); u.shade.value.copy(now.shade).multiplyScalar(now.fill);
      const part = (sky.minute - sky.rise) / (sky.set - sky.rise), up = part > -0.04 && part < 1.04;
      u.height.value = up ? 0.27 + 0.62 * Math.max(0, Math.sin(Math.PI * part)) : 0.72; u.side.value = up ? 0.16 + 0.3 * part : 0.27;
      lens.visible = u.wet.value > 0.02; lens.material.uniforms.room.value = view; lens.material.uniforms.ratio.value = ratio;
    },
  };
}
