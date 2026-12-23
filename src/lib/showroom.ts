import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { circuit, DARK, ROOM } from "./circuit";

/** What model/showroom.py stored as white in the light pictures. */
const RANGE = 3;
const FOV = 38, V = Math.tan(T.MathUtils.degToRad(FOV / 2)), clamp = T.MathUtils.clamp, ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);
/** The shirt floats over the display; the camera frames both. Regions are parts of the screen: x, y, width, height. */
const MIDDLE = new T.Vector3(0, 1.42, 0), SUBJECT = [2.15, 3.05], WIDE = [0.5, 0.08, 0.46, 0.84], TALL = [0.1, 0.1, 0.8, 0.42], FLOAT = 1.75;

type Setup = { small: boolean; /** Reduced motion: one still picture. */ still: boolean; signal: AbortSignal; fail: () => void };

export async function mountShowroom(host: HTMLElement, { small, still, signal, fail }: Setup) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const dark = new T.Color(DARK).convertLinearToSRGB(); // as numbers for the screen: the shaders below write screen colours themselves
  renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.setClearColor(dark);
  const canvas = renderer.domElement; canvas.addEventListener("webglcontextlost", fail);
  const textures = new T.TextureLoader(), size = small ? "-small" : "";
  const light = async (name: string) => { const t = await textures.loadAsync(`/shop/${name}${size}.webp`); t.flipY = false; t.anisotropy = 4; return t; };
  const [gltf, walls, ground] = await Promise.all([new GLTFLoader().loadAsync("/shop/showroom.glb"), light("room"), light("floor")])
    .then((all) => { signal.throwIfAborted(); return all; }).catch((e) => { renderer.dispose(); renderer.forceContextLoss(); throw e; });

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.02, 60);
  // `lit` turns the lights of the room up, `made` puts the shirt together, `spin` is its angle
  const u = { lit: { value: 0 }, made: { value: 0 }, dark: { value: dark }, time: { value: 0 }, dot: { value: 1 } };
  const show = `uniform vec3 dark; uniform float lit;
    vec3 screen(vec3 c) { c = c / (1.0 + 0.32 * c); return mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0001)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    float grain() { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0; } // soft light without bands
    vec3 arrive(vec3 c) { return mix(dark, c, lit); }`;
  const baked = (map: T.Texture, floor: boolean) => new T.ShaderMaterial({
    uniforms: { ...u, map: { value: map } }, transparent: floor,
    vertexShader: "varying vec2 at; varying vec3 seen; void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); seen = p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: `uniform sampler2D map; varying vec2 at; varying vec3 seen; ${show}
      void main() { vec3 c = texture2D(map, at).rgb; c = c * c * ${RANGE.toFixed(2)};
        ${floor ? "float flat_ = pow(1.0 - clamp(dot(normalize(-seen), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0), 2.0);" : ""}
        gl_FragColor = vec4(arrive(screen(c * 0.62) + grain()), ${floor ? "mix(1.0, mix(0.92, 0.62, flat_), lit)" : "1.0"}); }`,
  });
  const plain = (code: string, more: Partial<T.ShaderMaterialParameters> = {}) => new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float made; varying vec3 n, eye; varying float up; void main() { up = position.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); eye = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float made, lit; varying vec3 n, eye; varying float up; void main() { float here = smoothstep(up - 0.25, up + 0.25, made * 3.0 - 1.5), face = dot(normalize(n), normalize(eye)); ${code} }`, ...more,
  });
  const part = (name: string) => gltf.scene.getObjectByName(name) as T.Mesh;
  const room = part("room"), floor = part("floor"), glow = part("glow"), shirt = gltf.scene.getObjectByName("shirt")!;
  room.material = baked(walls, false); floor.material = baked(ground, true);
  glow.material = new T.ShaderMaterial({ uniforms: u, vertexShader: "varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader: `varying vec3 w; ${show} void main() { if (w.y < 0.0 && (w.z < -3.0 || w.y < -4.0)) discard; /* the frame and the halo leave no reflection, it would lie across the words */ gl_FragColor = vec4(arrive(vec3(0.84, 0.91, 1.0)), 1.0); }` });
  const fill = plain("float rim = pow(1.0 - abs(face), 2.5); gl_FragColor = vec4(mix(vec3(0.12, 0.2, 0.62), vec3(0.62, 0.74, 1.0), rim), here * (0.1 + 0.42 * rim));", { side: T.DoubleSide });
  const weave = plain("gl_FragColor = vec4(vec3(0.72, 0.82, 1.0), here * mix(0.1, 0.62, smoothstep(-0.25, 0.35, face)));");
  // The export holds the shirt as a surface and as the lines of its weave. It is centred here, so it turns around itself.
  const meshes: T.Mesh[] = []; let weaveLines: T.LineSegments | undefined;
  shirt.traverse((o) => { if (o instanceof T.LineSegments) { o.material = weave; weaveLines = o; } else if (o instanceof T.Mesh) { o.material = fill; meshes.push(o); } });
  const turning = new T.Group(); turning.add(shirt); shirt.position.set(0, 0, 0);

  // Particles that fly in from the tracks and become the shirt
  const points = (weaveLines ?? meshes[0]).geometry.attributes.position, scale = shirt.scale.x || 1, count = small ? 900 : 2400;
  const to = new Float32Array(count * 3), from = new Float32Array(count * 3), late = new Float32Array(count), v = new T.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(points, Math.floor(Math.random() * points.count)).multiplyScalar(scale); to.set([v.x, v.y, v.z], i * 3); late[i] = clamp((v.y + 0.75) / 1.5, 0, 1) * 0.45 + Math.random() * 0.12;
    const turn = Math.random() * Math.PI * 2, far = 1.6 + Math.random() * 2.6; from.set([Math.cos(turn) * far, -FLOAT + 0.05 + Math.random() * 0.5, Math.sin(turn) * far], i * 3);
  }
  const cloud = new T.BufferGeometry(); cloud.setAttribute("position", new T.BufferAttribute(to, 3)); cloud.setAttribute("start", new T.BufferAttribute(from, 3)); cloud.setAttribute("late", new T.BufferAttribute(late, 1));
  const dust = new T.Points(cloud, new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 start; attribute float late; uniform float made, time, dot; varying float bright;
      void main() { float t = clamp((made - late) / 0.43, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t); float a = (1.0 - t) * 2.4; vec3 s = vec3(start.x * cos(a) - start.z * sin(a), start.y, start.x * sin(a) + start.z * cos(a));
        vec3 q = mix(s, position, t); q.y += sin(t * 3.14159) * 0.25; vec4 p = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * p;
        bright = mix(0.9, 0.3 + 0.3 * sin(time * 1.4 + late * 90.0), t) * smoothstep(0.0, 0.06, made); gl_PointSize = dot * mix(2.4, 1.5, t) * 7.0 / -p.z; }`,
    fragmentShader: "uniform float lit; varying float bright; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.79, 0.87, 1.0), bright * lit * (1.0 - smoothstep(0.3, 1.0, r))); }",
  }));
  dust.frustumCulled = false; dust.visible = !still; turning.add(dust);

  // The floor is polished: everything stands under it once more, upside down, and shows through
  const above = new T.Group(); above.add(room, glow, turning);
  const below = new T.Group(); below.scale.y = -1; scene.add(above, below, floor);
  const mirror = turning.clone(true); // shares shapes and materials
  const roomBelow = new T.Mesh(room.geometry, (room.material as T.ShaderMaterial).clone()); roomBelow.position.copy(room.position); roomBelow.scale.copy(room.scale); (roomBelow.material as T.ShaderMaterial).uniforms = (room.material as T.ShaderMaterial).uniforms; (roomBelow.material as T.ShaderMaterial).side = T.BackSide;
  const glowBelow = new T.Mesh(glow.geometry, (glow.material as T.ShaderMaterial).clone()); glowBelow.position.copy(glow.position); glowBelow.scale.copy(glow.scale); (glowBelow.material as T.ShaderMaterial).uniforms = u; (glowBelow.material as T.ShaderMaterial).side = T.BackSide;
  below.add(roomBelow, glowBelow, mirror); below.traverse((o) => { o.renderOrder = -2; }); floor.renderOrder = -1; mirror.children.forEach((o) => { if (o instanceof T.Points) o.visible = false; });
  const track = circuit(true); scene.add(track.lines);

  let W = 1, H = 1, frame = 0, last = 0, dead = false, seen = 0, slow = 0, saving = 0, ratio = 1, spin = 0;
  /** `open` runs from the bare circuit (0) to the room with the shirt (1). */
  let open = 0, goal = 0, closed: (() => void) | undefined, shown: (() => void) | undefined;
  const pose = { far: 7, x: 0, y: 0 }, lean = { x: 0, y: 0, tx: 0, ty: 0 };
  function measure() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return false;
    ratio = Math.min(devicePixelRatio, small ? 1.6 : 2, Math.max(1, Math.sqrt(3.4e6 / (W * H))), [2, 1.5, 1.15, 1][saving]);
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; track.size(W, H, ratio); u.dot.value = ratio;
    const [x, y, w, h] = W / H < 1 ? TALL : WIDE; pose.far = clamp(Math.max(SUBJECT[0] / (2 * V * camera.aspect * w), SUBJECT[1] / (2 * V * h)), 5.4, 12); pose.x = x + w / 2 - 0.5; pose.y = y + h / 2 - 0.5;
    return true;
  }
  const START = new T.Vector3(0, 2.25, 14.2), DEEP = 1, plane = new T.Matrix4().makeBasis(new T.Vector3(DEEP * V, 0, 0), new T.Vector3(0, DEEP * V, 0), new T.Vector3(0, 0, 1)).setPosition(START.x, START.y, START.z - DEEP);
  track.u.plane.value.copy(plane);
  function draw(dt: number) {
    const seconds = performance.now() / 1000, move = ease(clamp(open / 0.82, 0, 1)), here = 1 - (1 - move) ** 1.6;
    track.u.time.value = u.time.value = still ? 0.4 : seconds; track.u.morph.value = clamp(open / 0.62, 0, 1); u.lit.value = ease(clamp((open - 0.16) / 0.5, 0, 1));
    track.u.opacity.value = 1 - 0.78 * ease(clamp((open - 0.45) / 0.55, 0, 1));
    if (still) u.made.value = 1; else if (goal && open > 0.55) u.made.value = Math.min(1, u.made.value + dt / 2.1); else if (!goal) u.made.value = Math.max(0, u.made.value - dt / 0.55);
    // It forms facing the visitor, turns slowly, and lingers on its front and back rather than on its sides.
    if (u.made.value > 0.5) spin += dt * 0.2;
    turning.rotation.y = mirror.rotation.y = still ? -0.4 : -0.4 + spin - 0.32 * (Math.sin(2 * (spin - 0.4)) + Math.sin(0.8)); turning.position.y = mirror.position.y = FLOAT + (still ? 0 : 0.03 * Math.sin(seconds * 0.9));
    const k = 1 - Math.exp(-dt * 3); lean.x += (lean.tx - lean.x) * k; lean.y += (lean.ty - lean.y) * k;
    camera.position.set(T.MathUtils.lerp(START.x, MIDDLE.x + lean.x, here), T.MathUtils.lerp(START.y, MIDDLE.y + 0.12 + lean.y, here), T.MathUtils.lerp(START.z, pose.far, here));
    camera.lookAt(MIDDLE.x, T.MathUtils.lerp(START.y, MIDDLE.y, here), 0); camera.setViewOffset(W, H, -pose.x * here * W, -pose.y * here * H, W, H); camera.updateProjectionMatrix();
    above.visible = below.visible = floor.visible = u.lit.value > 0; mirror.visible = saving < 3;
    renderer.render(scene, camera);
  }
  function tick(t: number) {
    frame = 0; if (dead) return;
    const real = last ? (t - last) / 1000 : 0.016, dt = Math.min(0.06, real); last = t;
    if (goal !== open) { open = clamp(open + (goal ? dt / 1.9 : -dt / 1.05), 0, 1); if (still) open = goal; }
    draw(dt);
    if (shown) { shown(); shown = undefined; }
    if (!open && !goal && closed) { closed(); closed = undefined; }
    // A slow device draws fewer points first, and the reflection of the shirt goes last.
    if (open === 1 && real < 0.5) { seen++; slow += real; if (seen === 40) { if (slow / seen > 0.024 && saving < 3) { saving++; measure(); } seen = slow = 0; } }
    if (!still) wake();
  }
  function wake() { if (!frame && !dead && !document.hidden) frame = requestAnimationFrame(tick); }
  const pointer = (e: PointerEvent) => { lean.tx = (e.clientX / innerWidth - 0.5) * 0.5; lean.ty = (0.5 - e.clientY / innerHeight) * 0.22; };
  const back = () => { last = 0; wake(); };
  if (!still) addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("visibilitychange", back);
  const ro = new ResizeObserver(() => { if (measure()) wake(); });
  measure(); draw(0); // everything is prepared now, not at the moment it has to move
  above.visible = below.visible = floor.visible = true; renderer.compile(scene, camera); renderer.initTexture(walls); renderer.initTexture(ground);
  host.append(canvas); ro.observe(host);

  return {
    /** Starts from the bare circuit and opens the room. `first` is called when the first picture is there. */
    open(first: () => void) { goal = 1; shown = first; wake(); },
    /** Folds the room back into the circuit, which then keeps running until the scene is disposed. */
    close(done: () => void) { goal = 0; closed = done; wake(); },
    dispose() {
      dead = true; cancelAnimationFrame(frame); ro.disconnect(); removeEventListener("pointermove", pointer); document.removeEventListener("visibilitychange", back); canvas.removeEventListener("webglcontextlost", fail);
      scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.LineSegments || o instanceof T.Points) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
      walls.dispose(); ground.dispose(); canvas.remove(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
