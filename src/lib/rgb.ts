import * as T from "three";
import { inTower } from "./journey";

/** The colours that run through the computer's own lights: ice, azure, royal and violet, round and round. */
const STOPS = [[0.03, 0.42, 1], [0.05, 0.13, 1], [0.42, 0.09, 1], [0.32, 0.72, 1]] as const;
const GLSL = `vec3 rgb(float t) { t = fract(t) * 4.0; vec3 ${STOPS.map((s, i) => `c${i} = vec3(${s.map((v) => v.toFixed(2)).join()})`).join(", ")};
  return t < 1.0 ? mix(c0, c1, t) : t < 2.0 ? mix(c1, c2, t - 1.0) : t < 3.0 ? mix(c2, c3, t - 2.0) : mix(c3, c0, t - 3.0); }`;
export const colour = (to: T.Color, t: number) => { const f = (((t % 1) + 1) % 1) * 4, i = Math.floor(f) % 4, a = STOPS[i], b = STOPS[(i + 1) % 4], k = f - Math.floor(f); return to.setRGB(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); };

/** The two light strips: along the top of the case and along the cover of the power supply. */
const STRIPS = [[inTower(-2.02, -0.98, 5.0), inTower(2.02, -0.98, 5.0)], [inTower(-2.02, -1.04, 1.45), inTower(2.02, -1.04, 1.45)]];

/**
 * The lights inside the case, like in any gaming computer: rings around the fans, lit blades, two strips, and the light all
 * of them throw on the parts. The baked pictures know nothing of colours that move, so the parts work this out themselves.
 */
export function glowing(scene: T.Scene, power: { value: number }, night: { value: number }) {
  // How far the colours have travelled, and where the fans are: three at the side, one at the back
  const tide = { value: 0 }, fans = { value: [4.28, 3.06, 1.84].map((z) => inTower(1.42, 0.05, z)).concat(inTower(-1.7, -0.51, 3.9)) }, strips = { value: STRIPS.flat() };
  // The colours the lights throw, worked out once for each frame: one for each fan, and three along each strip
  const hues = { value: Array.from({ length: 10 }, () => new T.Color()) };
  const u = { power, night, tide, fans, strips };
  const add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false } as const;
  const halo = new T.ShaderMaterial({
    ...add, side: T.DoubleSide, uniforms: { ...u, own: { value: 0 } },
    vertexShader: "varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${GLSL} uniform float power, night, tide, own; varying vec2 q;
      void main() { float r = length(q), a = atan(q.y, q.x) / 6.2831853, d = abs(r - 0.585);
        float line = smoothstep(0.03, 0.008, d) * 1.1 + exp(-d * 12.0) * 0.42;
        vec3 c = rgb(a + tide * 2.0 + own) * line + vec3(0.28) * smoothstep(0.014, 0.0, d);
        gl_FragColor = vec4(c * power * mix(0.8, 1.0, night) * smoothstep(0.78, 0.66, r), 1.0); }`,
  });
  const made: T.Mesh[] = [];
  const put = (g: T.BufferGeometry, m: T.Material) => { const o = new T.Mesh(g, m); o.renderOrder = 3; scene.add(o); made.push(o); return o; };
  const plane = new T.PlaneGeometry(1.56, 1.56);
  [[1.42, 0.36, 4.28], [1.42, 0.36, 3.06], [1.42, 0.36, 1.84], [-1.93, -0.51, 3.9]].forEach(([x, y, z], i) => {
    const m = halo.clone(); m.uniforms = { ...u, own: { value: i * 0.16 } };
    const o = put(plane, m); o.position.copy(inTower(x, y, z)); o.rotation.y = -0.34 + (i === 3 ? Math.PI / 2 : 0); if (i === 3) o.scale.setScalar(0.512 / 0.585);
  });
  STRIPS.forEach(([a, b], i) => {
    const o = put(new T.BoxGeometry(a.distanceTo(b), 0.03, 0.03), new T.ShaderMaterial({
      uniforms: { ...u, own: { value: i * 0.4 } }, toneMapped: false,
      vertexShader: "varying float x; void main() { x = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `${GLSL} uniform float power, tide, own; varying float x; void main() { gl_FragColor = vec4(mix(vec3(0.02, 0.03, 0.08), rgb(x * 0.16 - tide * 2.0 + own) * 1.25 + 0.22, power), 1.0); }`,
    }));
    o.position.copy(a).lerp(b, 0.5); o.rotation.y = -0.34;
  });
  return {
    /** Moves the colours on. Off, nothing of it is drawn. */
    update(by: number) { tide.value = (tide.value + by) % 1; for (const o of made) o.visible = power.value > 0; for (let i = 0; i < 10; i++) colour(hues.value[i], i < 4 ? tide.value * 2 + i * 0.16 : ((i - 4) % 3 - 1) * 0.325 - tide.value * 2 + (i > 6 ? 0.4 : 0)); },
    now: () => tide.value * 2,
    /** Lets a baked part take the light. Only surfaces that face the lights do, so the outside of the case stays as it is. */
    onto(shader: T.WebGLProgramParametersWithUniforms) {
      Object.assign(shader.uniforms, { hues, fans, strips });
      shader.vertexShader = `varying vec3 there;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nthere = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = `uniform vec3 hues[10], fans[4], strips[4]; varying vec3 there;
        vec3 thrown(vec3 l, vec3 up, float close) { float d = dot(l, l); return vec3(max(0.0, dot(up, l)) * inversesqrt(d) / (close + d)); }
        vec3 along(vec3 a, vec3 b, vec3 c0, vec3 c1, vec3 c2, vec3 up) { b -= a; float k = clamp(dot(there - a, b) / 16.32, 0.04, 0.96); return thrown(a + b * k - there, up, 0.12) * (k < 0.5 ? mix(c0, c1, k * 2.0) : mix(c1, c2, k * 2.0 - 1.0)); }
        ${shader.fragmentShader}`.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (power > 0.0) {
          vec3 up = inverseTransformDirection(normal, viewMatrix);
          vec3 sum = (hues[0] * thrown(fans[0] - there, up, 0.35) + hues[1] * thrown(fans[1] - there, up, 0.35) + hues[2] * thrown(fans[2] - there, up, 0.35)) * 0.8 + hues[3] * thrown(fans[3] - there, up, 0.35) * 0.55
            + (along(strips[0], strips[1], hues[4], hues[5], hues[6], up) + along(strips[2], strips[3], hues[7], hues[8], hues[9], up)) * 0.34;
          reflectedLight.indirectDiffuse += sum * power * mix(0.75, 0.9, night) * (diffuseColor.rgb + 0.06);
        }`);
    },
    /** Lets the clear blades of a fan glow from its ring inwards. */
    blades(shader: T.WebGLProgramParametersWithUniforms) {
      Object.assign(shader.uniforms, { tide, power });
      shader.fragmentShader = `uniform float tide, power;\n${GLSL}\n${shader.fragmentShader}`.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        float lit = power * smoothstep(0.08, 0.5, length(blade.xy)); reflectedLight.indirectDiffuse *= 1.0 - 0.72 * lit; reflectedLight.indirectSpecular *= 1.0 - 0.5 * lit; // the room no longer washes the colour out
        reflectedLight.indirectDiffuse += rgb(atan(blade.y, blade.x) / 6.2831853 + tide * 2.0) * lit * 0.6;`);
    },
    dispose() { for (const o of made) { scene.remove(o); o.geometry.dispose(); (o.material as T.Material).dispose(); } halo.dispose(); },
  };
}
