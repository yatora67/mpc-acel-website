import * as T from "three";
import { inTower } from "./journey";

/** One light strip, along the top of the case. */
const STRIP = [inTower(-2.02, -0.98, 5.0), inTower(2.02, -0.98, 5.0)];
/** The light blue of the letters of ACEL (#8fb0ff), as light. */
const BLUE = "vec3(0.27, 0.43, 1.0)";

/**
 * The lights inside the case, all in one quiet blue: thin rings around the fans, one strip, and the light they throw on the
 * parts. The baked pictures know nothing of them, so the parts work this out themselves.
 */
export function lights(scene: T.Scene, power: { value: number }, night: { value: number }) {
  // Three fans at the side, one at the back
  const fans = { value: [4.28, 3.06, 1.84].map((z) => inTower(1.42, 0.05, z)).concat(inTower(-1.7, -0.51, 3.9)) }, strip = { value: STRIP };
  const halo = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, side: T.DoubleSide, uniforms: { power, night },
    vertexShader: "varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float power, night; varying vec2 q;
      void main() { float r = length(q), d = abs(r - 0.585); gl_FragColor = vec4(${BLUE} * (smoothstep(0.026, 0.008, d) * 1.1 + exp(-d * 11.0) * 0.4) * power * mix(0.8, 1.0, night) * smoothstep(0.78, 0.66, r), 1.0); }`,
  });
  const line = new T.ShaderMaterial({
    uniforms: { power }, toneMapped: false, vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float power; void main() { gl_FragColor = vec4(mix(vec3(0.02, 0.03, 0.08), vec3(0.5, 0.66, 1.0), power), 1.0); }",
  });
  const made: T.Mesh[] = [];
  const put = (g: T.BufferGeometry, m: T.Material, at: T.Vector3, turn: number) => { const o = new T.Mesh(g, m); o.renderOrder = 3; o.position.copy(at); o.rotation.y = turn; scene.add(o); made.push(o); return o; };
  const plane = new T.PlaneGeometry(1.56, 1.56);
  for (const z of [4.28, 3.06, 1.84]) put(plane, halo, inTower(1.42, 0.36, z), -0.34);
  put(plane, halo, inTower(-1.93, -0.51, 3.9), -0.34 + Math.PI / 2).scale.setScalar(0.512 / 0.585);
  put(new T.BoxGeometry(STRIP[0].distanceTo(STRIP[1]), 0.022, 0.022), line, STRIP[0].clone().lerp(STRIP[1], 0.5), -0.34);
  return {
    /** Off, nothing of it is drawn. */
    update() { for (const o of made) o.visible = power.value > 0; },
    /** Lets a baked part take the light. Only surfaces that face the lights do, so the outside of the case stays as it is. */
    onto(shader: T.WebGLProgramParametersWithUniforms) {
      Object.assign(shader.uniforms, { fans, strip });
      shader.vertexShader = `varying vec3 there;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nthere = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = `uniform vec3 fans[4], strip[2]; varying vec3 there;
        float thrown(vec3 l, vec3 up, float close) { float d = dot(l, l); return max(0.0, dot(up, l)) * inversesqrt(d) / (close + d); }
        float along(vec3 a, vec3 b, vec3 up) { b -= a; return thrown(a + b * clamp(dot(there - a, b) / 16.32, 0.04, 0.96) - there, up, 0.12); }
        ${shader.fragmentShader}`.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (power > 0.0) {
          vec3 up = inverseTransformDirection(normal, viewMatrix);
          float sum = (thrown(fans[0] - there, up, 0.35) + thrown(fans[1] - there, up, 0.35) + thrown(fans[2] - there, up, 0.35)) * 1.05 + thrown(fans[3] - there, up, 0.35) * 0.6 + along(strip[0], strip[1], up) * 0.7;
          reflectedLight.indirectDiffuse += ${BLUE} * sum * power * (diffuseColor.rgb + 0.05);
        }`);
    },
    /** Lets the clear blades of a fan glow from its ring inwards. */
    blades(shader: T.WebGLProgramParametersWithUniforms) {
      Object.assign(shader.uniforms, { power });
      shader.fragmentShader = `uniform float power;\n${shader.fragmentShader}`.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += ${BLUE} * power * mix(0.38, 0.7, night) * smoothstep(0.1, 0.55, length(blade.xy)) * smoothstep(-0.085, 0.06, blade.z);`);
    },
    dispose() { for (const o of made) { scene.remove(o); o.geometry.dispose(); } halo.dispose(); line.dispose(); },
  };
}
