import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { Holiday } from "./holidays";

type Tools = { small: boolean; night: { value: number }; /** The finishes of the computer. */ paint: (finish: string) => T.Material; /** Paper with a lamp in it. */ lantern: T.Material };
export type Decor = Awaited<ReturnType<typeof decorate>>;

/** Puts the decorations of a holiday into the classroom. Loaded after the first picture, so the page never waits for it. */
export async function decorate(scene: T.Scene, id: Holiday, { small, night, paint, lantern }: Tools) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/model/holidays/${id}.glb`);
  const time = { value: 0 }, mine: T.Material[] = [], keep = <M extends T.Material>(m: M) => { mine.push(m); return m; };
  /** Little bulbs: pale by day, warm at night, each with its own slow twinkle. */
  const bulb = (far: boolean) => {
    const m = keep(new T.MeshBasicMaterial());
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { time, night });
      shader.vertexShader = `uniform float time; varying float twinkle;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvec3 w = (modelMatrix * vec4(position, 1.0)).xyz; float own = fract(sin(dot(floor(w * 3.0 + 0.5), vec3(12.98, 78.23, 37.7))) * 4375.5); twinkle = 0.72 + 0.28 * sin(time * (0.6 + own) + own * 40.0);");
      shader.fragmentShader = `uniform float night; varying float twinkle;\n${shader.fragmentShader}`.replace("#include <color_fragment>", `diffuseColor.rgb = mix(vec3(1.0, 0.95, 0.88), ${far ? "vec3(5.0, 3.0, 1.2)" : "vec3(1.7, 0.72, 0.2)"}, night) * twinkle;`);
    };
    m.customProgramCacheKey = () => `bulb-${far}`;
    return m;
  };
  const near = bulb(false), far = bulb(true);
  const ground = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 at; void main() { float r = length(at - 0.5) * 2.0; gl_FragColor = vec4(0.03, 0.05, 0.16, 0.42 * pow(max(0.0, 1.0 - r), 1.4)); }" }));
  const glass = keep(new T.MeshStandardMaterial({ color: "#8e9be0", roughness: 0.04, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide }));
  // What hangs by the window sways a little, from where it is tied
  const hanging = new T.Group(), standing = new T.Group(); hanging.position.set(0, 14.4, 0); scene.add(hanging, standing);
  for (const o of [...gltf.scene.children]) {
    const room = o.name.startsWith("room");
    if (room) { o.position.y -= 14.4; hanging.add(o); } else standing.add(o);
    o.traverse((q) => {
      if (!(q instanceof T.Mesh)) return;
      const finish = (q.material as T.Material).name;
      q.material = finish === "glow_bulb" ? (room ? far : near) : finish === "glow_lamp" ? lantern : finish === "shadow" ? ground : finish === "glass" ? glass : paint(finish);
      if (room) q.layers.set(1); if (finish === "shadow") q.renderOrder = 1;
    });
  }

  // Paper and petals in the air, and fireworks outside at night
  let fall: T.InstancedMesh | undefined, sparks: T.Points | undefined;
  if (id === "newyear" || id === "valentines") {
    const hearts = id === "valentines", count = small ? 34 : 70, shape = new T.Shape();
    if (hearts) { shape.moveTo(0, -0.09); shape.bezierCurveTo(0.12, 0.0, 0.08, 0.09, 0, 0.045); shape.bezierCurveTo(-0.08, 0.09, -0.12, 0.0, 0, -0.09); } else { shape.moveTo(-0.06, -0.035); shape.lineTo(0.06, -0.035); shape.lineTo(0.06, 0.035); shape.lineTo(-0.06, 0.035); }
    fall = new T.InstancedMesh(new T.ShapeGeometry(shape, 5), keep(new T.MeshBasicMaterial({ side: T.DoubleSide })), hearts ? Math.round(count / 2.4) : count); fall.frustumCulled = false; scene.add(fall);
    const c = new T.Color(); for (let i = 0; i < fall.count; i++) fall.setColorAt(i, c.set(["#eff3ff", "#8e9be0", "#4b68d8", "#c9d3fb"][i % 4]));
  }
  if (id === "newyear") {
    const n = small ? 40 : 70, burst = 3, way = new Float32Array(n * burst * 3), which = new Float32Array(n * burst);
    for (let i = 0; i < n * burst; i++) { const a = i * 2.39996, z = 1 - ((i % n) + 0.5) / n * 2, r = Math.sqrt(1 - z * z); way.set([Math.cos(a) * r, z, 0], i * 3); which[i] = Math.floor(i / n); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(way, 3)); g.setAttribute("which", new T.BufferAttribute(which, 1));
    sparks = new T.Points(g, keep(new T.ShaderMaterial({
      uniforms: { time, night }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float which; uniform float time; varying float bright; varying vec3 tint;
        void main() { float t = time * 0.3 + which * 0.37, round = floor(t), k = fract(t) * 1.7, h = fract(sin(round * 12.7 + which * 5.1) * 437.5), h2 = fract(h * 57.3);
          vec3 p = vec3(7.2 + 6.4 * h, 7.6 + 3.6 * h2, -9.45) + position * (1.7 + h2) * (1.0 - exp(-k * 3.4)) - vec3(0.0, k * k * 0.55, 0.0);
          bright = k < 1.5 ? pow(max(0.0, 1.0 - k / 1.5), 1.3) : 0.0; tint = mix(vec3(0.55, 0.68, 1.0), vec3(1.0, 0.95, 0.88), step(0.5, h2)); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = 150.0 / -v.z; }`,
      fragmentShader: "uniform float night; varying float bright; varying vec3 tint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(tint * 6.0, bright * night * (1.0 - smoothstep(0.2, 1.0, r))); }",
    })));
    sparks.frustumCulled = false; sparks.layers.set(1); scene.add(sparks);
  }
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  return {
    /** `bright` is the light of the room, so paper in the air is not lit when nothing else is. */
    update(seconds: number, bright: number) {
      time.value = seconds; hanging.rotation.z = Math.sin(seconds * 0.55) * 0.007; hanging.rotation.x = Math.sin(seconds * 0.4 + 1) * 0.005;
      if (sparks) sparks.visible = night.value > 0.05;
      if (!fall) return;
      (fall.material as T.MeshBasicMaterial).color.setScalar(bright);
      for (let i = 0; i < fall.count; i++) {
        const own = (i * 0.618) % 1, t = (seconds * (0.035 + 0.03 * own) + i * 0.377) % 1;
        p.set(-10 + ((i * 7.13) % 20) + 0.6 * Math.sin(seconds * 0.5 + i), 11 - 11.2 * t, -5 + ((i * 3.71) % 9)); q.setFromEuler(e.set(seconds * (0.6 + own) + i, i, seconds * 0.4 + own * 6)); fall.setMatrixAt(i, m.compose(p, q, one));
      }
      fall.instanceMatrix.needsUpdate = true;
    },
    dispose() { mine.forEach((x) => x.dispose()); fall?.dispose(); },
  };
}
