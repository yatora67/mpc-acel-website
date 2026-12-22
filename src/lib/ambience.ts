import * as T from "three";

type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };

const soft = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
  const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  f.addColorStop(0, "rgba(255,255,255,.5)"); f.addColorStop(0.4, "rgba(255,255,255,.16)"); f.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
};

/** What makes the classroom feel alive: leaves moving in the sunlight, shafts of light and dust. */
export function ambience(scene: T.Scene, small: boolean, wood: T.Texture, chalk: T.Texture, wet: { value: number }) {
  const time = { value: 0 }, dark = { value: 0 }, glow = { value: new T.Color() };
  let strength = 1;
  wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.anisotropy = chalk.anisotropy = 8; chalk.flipY = false;

  /** Wood grain, chalk, floor tiles and moving leaf shadows for everything that is not the computer. */
  const surface = (shader: Shader, finish: string) => {
    Object.assign(shader.uniforms, { woodMap: { value: wood }, chalkMap: { value: chalk }, time, wet });
    shader.vertexShader = `varying vec3 vRoom, vFace;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoom = (modelMatrix * vec4(position, 1.0)).xyz; vFace = mat3(modelMatrix) * normal;");
    const look = finish === "wood" || finish === "oak" ? `
        vec3 side = abs(vFace);
        vec2 grain = side.y > side.x && side.y > side.z ? vRoom.xz : side.x > side.z ? vRoom.zy : vRoom.xy;
        if (side.y < 0.5 && ${finish === "oak" ? "true" : "false"}) grain = grain.yx;
        float plank = floor(grain.y / 1.42);
        float seam = smoothstep(0.0, 0.03, abs(fract(grain.y / 1.42) - 0.5) * -1.42 + 0.71);
        diffuseColor.rgb *= texture2D(woodMap, vec2(grain.x * 0.1 + plank * 0.37, grain.y * 0.16 + plank * 0.21)).r * mix(0.55, 1.12, seam);`
      : finish === "slate" ? `
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 1.0), texture2D(chalkMap, vec2((vRoom.x + 14.0) / 18.2, 1.0 - (vRoom.y - 2.0) / 12.0)).r * 0.8);`
      : finish === "tile" ? `
        vec2 cell = abs(fract(vRoom.xz / 4.0) - 0.5) * 4.0, soften = fwidth(vRoom.xz) + 0.02;
        vec2 joint = smoothstep(vec2(1.96) - soften, vec2(1.96), cell);
        vec2 id = floor(vRoom.xz / 4.0);
        diffuseColor.rgb *= (0.95 + 0.07 * fract(sin(dot(id, vec2(12.9, 78.2))) * 437.5)) * (1.0 - 0.3 * max(joint.x, joint.y));` : "";
    shader.fragmentShader = `uniform sampler2D woodMap, chalkMap; uniform float time, wet; varying vec3 vRoom, vFace;
      float leaves(vec2 p) {
        p += 0.22 * vec2(sin(time * 0.7 + p.y * 0.8), cos(time * 0.55 + p.x * 0.7));
        float n = sin(p.x * 1.7 + sin(p.y * 1.3)) * sin(p.y * 1.9 + sin(p.x * 1.1 + 2.0)) + 0.6 * sin(p.x * 3.9 + 1.0 + time * 0.3) * sin(p.y * 3.3 + 2.0);
        return smoothstep(0.1, 0.75, n);
      }
      // Shadows of water running down the windows
      float runs(vec2 p) {
        float x = p.x * 5.0 + 0.5 * sin(p.y * 1.7), lane = floor(x), s = fract(sin(lane * 91.7) * 437.5);
        float y = fract(p.y * (0.16 + 0.1 * s) + time * (0.1 + 0.22 * s) + s * 7.0);
        return smoothstep(0.5, 0.1, abs(fract(x) - 0.5)) * smoothstep(0.0, 0.1, y) * smoothstep(0.75, 0.1, y);
      }
      ${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>${look}`)
      // Only sunlit places are bright enough to carry a leaf shadow.
      .replace("irradiance += baked * PI;", "baked *= 1.0 - 0.42 * leaves(vec2(vRoom.x - vRoom.y, vRoom.z + vRoom.y * 0.8) * 0.8) * smoothstep(0.75, 1.25, dot(day, vec3(0.333))) * (1.0 - wet);\n        baked *= 1.0 - 0.3 * wet * runs(vec2(vRoom.x - vRoom.y * 0.3, vRoom.y + vRoom.z)) * smoothstep(0.12, 0.5, dot(day, vec3(0.333)) + night * dot(dark * dark, vec3(1.5)));\n        irradiance += baked * PI;");
  };

  // Shafts of sunlight from the windows on the left
  const beams = new T.Group(), haze = soft();
  for (const [x, w, tilt, k] of [[-9, 4, 1.02, 0.12], [-4.5, 2.4, 0.98, 0.09], [1.5, 4.6, 1.0, 0.07]]) {
    const m = new T.Mesh(new T.PlaneGeometry(w, 34), new T.MeshBasicMaterial({ map: haze, color: "#f4f1ea", transparent: true, opacity: k, blending: T.AdditiveBlending, depthWrite: false }));
    m.position.set(x, 6.5, -5.5); m.rotation.z = tilt; m.layers.set(1); beams.add(m);
  }
  scene.add(beams);

  // Dust in the sunlight
  const count = small ? 200 : 420, at = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const near = i % 5 < 1;
    at.set(near ? [0.4 + Math.random() * 4.4, 0.8 + Math.random() * 4.6, -1 + Math.random() * 3.4] : [-13 + Math.random() * 26, 0.3 + Math.random() * 12, -7 + Math.random() * 15], i * 3);
    seed[i] = Math.random();
  }
  const geometry = new T.BufferGeometry(); geometry.setAttribute("position", new T.BufferAttribute(at, 3)); geometry.setAttribute("seed", new T.BufferAttribute(seed, 1));
  const height = { value: 800 };
  const dust = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { time, height, dark, glow }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float time, height; varying float vFade;
      void main() {
        vec3 p = position; float t = time * (0.12 + seed * 0.16);
        p += 0.5 * vec3(sin(t + seed * 40.0), sin(t * 0.8 + seed * 90.0), cos(t * 0.7 + seed * 60.0));
        vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(height * (0.025 + seed * 0.03) / -v.z, 1.5, 16.0);
        vFade = smoothstep(0.5, 1.6, -v.z) * (0.55 + 0.45 * sin(time * (0.5 + seed) + seed * 50.0));
      }`,
    fragmentShader: `uniform float dark; uniform vec3 glow; varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(glow, pow(max(0.0, 1.0 - d), 2.0) * vFade * mix(0.6, 0.3, dark));
      }`,
  }));
  dust.frustumCulled = false; scene.add(dust);

  return {
    surface,
    /** Sunbeams and dust take the colour of the light outside. */
    weather(night: number, beam: number, color: T.Color) {
      dark.value = night; strength = beam; glow.value.copy(color).lerp(new T.Color(1, 1, 1), 0.35);
      for (const b of beams.children) ((b as T.Mesh).material as T.MeshBasicMaterial).color.copy(color);
    },
    update(seconds: number, h: number) {
      time.value = seconds; height.value = h;
      beams.children.forEach((b, i) => { ((b as T.Mesh).material as T.MeshBasicMaterial).opacity = [0.12, 0.09, 0.07][i] * strength * (0.8 + 0.2 * Math.sin(seconds * 0.35 + i * 2)); });
    },
    textures: [wood, chalk, haze],
  };
}
