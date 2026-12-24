import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { circuit, DARK, ROOM } from "./circuit";
import { unit } from "./opening";
import { onTurned, turned } from "./upright";

/** What model/showroom.py stored as white in the light pictures. */
const RANGE = 3;
const clamp = T.MathUtils.clamp, ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);
/** The shirt floats over the display; the camera frames both, turning included: rings of radius and height. */
const MIDDLE = new T.Vector3(0, 1.42, 0), FLOAT = 1.75, RINGS = [[0.84, 0.97], [0.84, 2.54], [1.2, 0.36], [1.5, 0.04]];
/** Where the words of the page are, in pixels: the top of the heading, the end of the longest line, and the height no browser bar covers. */
export type Words = { top: number; right: number; seen: number };

type Setup = { small: boolean; /** Reduced motion: one still picture. */ still: boolean; words: () => Words; /** What can stand on the display; the first one does at the start. */ pieces: string[]; signal: AbortSignal; fail: () => void };

export async function mountShowroom(host: HTMLElement, { small, still, words, pieces, signal, fail }: Setup) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const dark = new T.Color(DARK).convertLinearToSRGB(); // as numbers for the screen: the shaders below write screen colours themselves
  renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.setClearColor(dark);
  const canvas = renderer.domElement; canvas.addEventListener("webglcontextlost", fail);
  const textures = new T.TextureLoader(), size = small ? "-small" : "";
  const light = async (name: string) => { const t = await textures.loadAsync(`/shop/${name}${size}.webp`); t.flipY = false; t.anisotropy = 4; return t; };
  const [gltf, walls, ground] = await Promise.all([new GLTFLoader().loadAsync("/shop/showroom.glb"), light("room"), light("floor")])
    .then((all) => { signal.throwIfAborted(); return all; }).catch((e) => { renderer.dispose(); renderer.forceContextLoss(); throw e; });

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.02, 60);
  // `lit` turns the lights of the room up, `made` puts the shirt together, `spin` is its angle
  const u = { lit: { value: 0 }, made: { value: 0 }, dark: { value: dark }, time: { value: 0 }, dot: { value: 1 } };
  const common = `uniform vec3 dark; uniform float lit;
    vec3 screen(vec3 c) { c = c / (1.0 + 0.32 * c); return mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0001)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    float grain() { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0; } // soft light without bands
    vec3 arrive(vec3 c) { return mix(dark, c, lit); }`;
  const baked = (map: T.Texture, floor: boolean) => new T.ShaderMaterial({
    uniforms: { ...u, map: { value: map } }, transparent: floor,
    vertexShader: "varying vec2 at; varying vec3 seen; void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); seen = p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: `uniform sampler2D map; varying vec2 at; varying vec3 seen; ${common}
      void main() { vec3 c = texture2D(map, at).rgb; c = c * c * ${RANGE.toFixed(2)};
        ${floor ? "float flat_ = pow(1.0 - clamp(dot(normalize(-seen), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0), 2.0);" : ""}
        gl_FragColor = vec4(arrive(screen(c * 0.62) + grain()), ${floor ? "mix(1.0, mix(0.92, 0.62, flat_), lit)" : "1.0"}); }`,
  });
  const plain = (code: string, made: { value: number }, more: Partial<T.ShaderMaterialParameters> = {}) => new T.ShaderMaterial({
    uniforms: { made }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec3 n, eye; varying float up; void main() { up = position.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); eye = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float made; varying vec3 n, eye; varying float up; void main() { float here = smoothstep(up - 0.25, up + 0.25, made * 3.0 - 1.5), face = dot(normalize(n), normalize(eye)); ${code} }`, ...more,
  });
  const part = (name: string) => gltf.scene.getObjectByName(name) as T.Mesh;
  const room = part("room"), floor = part("floor"), glow = part("glow");
  room.material = baked(walls, false); floor.material = baked(ground, true);
  glow.material = new T.ShaderMaterial({ uniforms: u, vertexShader: "varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader: `varying vec3 w; ${common} void main() { if (w.y < 0.0 && (w.z < -3.0 || w.y < -4.0)) discard; /* the frame and the halo leave no reflection, it would lie across the words */ gl_FragColor = vec4(arrive(vec3(0.84, 0.91, 1.0)), 1.0); }` });
  // Everything on the display is a surface and the lines of its weave. Each piece appears from its hem upwards (`made`) and turns by itself.
  type Piece = { id: string; here: T.Group; below: T.Group; made: { value: number }; spin: number; points: Float32Array };
  const ready = new Map<string, Piece>(), stand = new T.Group(), mirror = new T.Group();
  const prepare = (id: string, o: T.Object3D): Piece => {
    const made = { value: 0 }, here = new T.Group(); let points = new Float32Array(3);
    const fill = plain("float rim = pow(1.0 - abs(face), 2.5); gl_FragColor = vec4(mix(vec3(0.12, 0.2, 0.62), vec3(0.62, 0.74, 1.0), rim), here * (0.1 + 0.42 * rim));", made, { side: T.DoubleSide });
    const weave = plain("gl_FragColor = vec4(vec3(0.72, 0.82, 1.0), here * mix(0.1, 0.62, smoothstep(-0.25, 0.35, face)));", made);
    o.traverse((q) => { if (q instanceof T.LineSegments) q.material = weave; else if (q instanceof T.Mesh) q.material = fill; });
    o.position.set(0, 0, 0); here.add(o); o.updateMatrixWorld(true);
    o.traverse((q) => { if (!(q instanceof T.LineSegments)) return; const p = q.geometry.attributes.position, v = new T.Vector3(); points = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld).toArray(points, i * 3); });
    const below = here.clone(true); stand.add(here); mirror.add(below); below.traverse((q) => { q.renderOrder = -2; });
    const piece = { id, here, below, made, spin: 0, points }; ready.set(id, piece); return piece;
  };
  let current = prepare("shirt", gltf.scene.getObjectByName("shirt")!);
  /** It faces the visitor first, turns slowly, and lingers on its front and back rather than on its sides. */
  const angle = (spin: number) => (still ? -0.4 : -0.4 + spin - 0.32 * (Math.sin(2 * (spin - 0.4)) + Math.sin(0.8)));

  // Particles that fly in from the tracks and become the first piece, and later carry one piece over into the next
  const count = small ? 900 : 2400, to = new Float32Array(count * 3), from = new Float32Array(count * 3), late = new Float32Array(count), swirl = { value: 2.4 };
  for (let i = 0; i < count; i++) { const turn = Math.random() * Math.PI * 2, far = 1.6 + Math.random() * 2.6; from.set([Math.cos(turn) * far, -FLOAT + 0.05 + Math.random() * 0.5, Math.sin(turn) * far], i * 3); }
  const cloud = new T.BufferGeometry(); cloud.setAttribute("position", new T.BufferAttribute(to, 3)); cloud.setAttribute("start", new T.BufferAttribute(from, 3)); cloud.setAttribute("late", new T.BufferAttribute(late, 1));
  const gather = (piece: Piece) => {
    for (let i = 0; i < count; i++) { const k = Math.floor(Math.random() * piece.points.length / 3) * 3; to.set([piece.points[k], piece.points[k + 1], piece.points[k + 2]], i * 3); late[i] = clamp((piece.points[k + 1] + 0.75) / 1.5, 0, 1) * 0.45 + Math.random() * 0.12; }
    for (const a of Object.values(cloud.attributes)) a.needsUpdate = true;
  };
  gather(current);
  const dust = new T.Points(cloud, new T.ShaderMaterial({
    uniforms: { ...u, swirl }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 start; attribute float late; uniform float made, time, dot, swirl; varying float bright;
      void main() { float t = clamp((made - late) / 0.43, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t); float a = (1.0 - t) * swirl; vec3 s = vec3(start.x * cos(a) - start.z * sin(a), start.y, start.x * sin(a) + start.z * cos(a));
        vec3 q = mix(s, position, t); float way = sin(t * 3.14159); q.y += way * 0.25; q.xz *= 1.0 + way * (swirl > 0.0 ? 0.0 : 0.9); vec4 p = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * p;
        bright = mix(0.9, 0.3 + 0.3 * sin(time * 1.4 + late * 90.0), t) * (swirl > 0.0 ? smoothstep(0.0, 0.06, made) : 1.0); gl_PointSize = dot * mix(2.4, 1.5, t) * 7.0 / -p.z; }`,
    fragmentShader: "uniform float lit; varying float bright; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.79, 0.87, 1.0), bright * lit * (1.0 - smoothstep(0.3, 1.0, r))); }",
  }));
  dust.frustumCulled = false; dust.visible = !still; stand.add(dust);
  const waiting = new Map<string, Promise<Piece>>();
  const load = (id: string) => {
    const had = ready.get(id); if (had) return Promise.resolve(had);
    if (!waiting.has(id)) waiting.set(id, new GLTFLoader().loadAsync(`/shop/${id}.glb`).then((g) => prepare(id, g.scene)).catch((e) => { waiting.delete(id); throw e; }));
    return waiting.get(id)!;
  };
  let wanted = "shirt";
  /** The pieces beside this one are fetched early, so an arrow never has to wait. */
  const beside = (id: string) => { const i = pieces.indexOf(id), n = pieces.length; if (i >= 0) for (const k of [i + 1, i + n - 1]) void load(pieces[k % n]).catch(() => {}); };
  /** False when its file cannot be had; then the last one stays. */
  async function show(id: string) {
    wanted = id; const next = await load(id).catch(console.error);
    if (dead || wanted !== id) return true;
    if (!next) { wanted = current.id; return false; }
    beside(id); if (next === current) return true;
    // The particles leave from where they are, seen from the piece they are going to
    next.spin = 0; const turn = angle(current.spin) - angle(0), c = Math.cos(turn), s = Math.sin(turn);
    if (u.made.value > 0.9) { for (let i = 0; i < count; i++) { const x = to[i * 3], z = to[i * 3 + 2]; from.set([x * c + z * s, to[i * 3 + 1], z * c - x * s], i * 3); } swirl.value = 0; }
    current = next; u.made.value = 0; gather(next); wake(); return true;
  }

  // The floor is polished: everything stands under it once more, upside down, and shows through
  const above = new T.Group(); above.add(room, glow, stand);
  const below = new T.Group(); below.scale.y = -1; scene.add(above, below, floor);
  const roomBelow = new T.Mesh(room.geometry, (room.material as T.ShaderMaterial).clone()); roomBelow.position.copy(room.position); roomBelow.scale.copy(room.scale); (roomBelow.material as T.ShaderMaterial).uniforms = (room.material as T.ShaderMaterial).uniforms; (roomBelow.material as T.ShaderMaterial).side = T.BackSide;
  const glowBelow = new T.Mesh(glow.geometry, (glow.material as T.ShaderMaterial).clone()); glowBelow.position.copy(glow.position); glowBelow.scale.copy(glow.scale); (glowBelow.material as T.ShaderMaterial).uniforms = u; (glowBelow.material as T.ShaderMaterial).side = T.BackSide;
  below.add(roomBelow, glowBelow, mirror); below.traverse((o) => { o.renderOrder = -2; }); floor.renderOrder = -1;
  const track = circuit(true); scene.add(track.lines);

  const pointed = matchMedia("(pointer: fine)").matches;
  let W = 1, H = 1, frame = 0, last = 0, dead = false, seen = 0, slow = 0, saving = 0, ratio = 1, tall = false, resting = false, ahead = false;
  /** `open` runs from the bare circuit (0) to the room with the shirt (1). */
  let open = 0, goal = 0, closed: (() => void) | undefined, shown: (() => void) | undefined;
  const pose = { far: 7, x: 0, y: 0 }, lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const START = new T.Vector3(0, 2.25, 14.2), DEEP = 1, plane = new T.Matrix4();
  function measure() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H || turned()) return false;
    ratio = Math.min(devicePixelRatio, Math.max(Math.min(small ? 1.6 : 2, [2, 1.5, 1.15, 1][saving]), pointed ? Math.sqrt(1e6 / (W * H)) : 0), Math.max(1, Math.sqrt(3.4e6 / (W * H)))); const rem = unit(); // as in machine.ts
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; track.size(W, H, ratio, rem); u.dot.value = ratio * rem;
    // Beside the words, or above them on an upright screen. That one sees more of the room at once, so the frame on the wall stays whole.
    const { top, right, seen: free } = words(); tall = W < free;
    camera.fov = tall ? 54 : 38; const V = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), zoom = H / 2 / V;
    plane.makeBasis(new T.Vector3(DEEP * V, 0, 0), new T.Vector3(0, DEEP * V, 0), new T.Vector3(0, 0, 1)).setPosition(START.x, START.y, START.z - DEEP); track.u.plane.value.copy(plane);
    const area = tall ? { x0: W * 0.04, x1: W * 0.96, y0: free * 0.03, y1: top - free * 0.045 } : { x0: Math.max(right + W * 0.03, W * 0.46), x1: W * 0.97, y0: free * 0.06, y1: free * 0.95 };
    const fit = (far: number) => { let x = 0, up = 0, down = 0; for (const [r, y] of RINGS) for (const z of [-r, 0, r]) { const k = zoom / (far - z), h = (y - MIDDLE.y) * k; x = Math.max(x, z ? 0 : r * k); up = Math.max(up, h); down = Math.max(down, -h); } return { x, up, down }; };
    let near = 4.6, far = 13.4;
    for (let i = 0; i < 22; i++) { const mid = (near + far) / 2, s = fit(mid); if (s.x * 2 <= area.x1 - area.x0 && s.up + s.down <= area.y1 - area.y0) far = mid; else near = mid; }
    const s = fit(far); pose.far = far; pose.x = (area.x0 + area.x1) / 2 / W - 0.5; pose.y = ((area.y0 + area.y1) / 2 + (s.up - s.down) / 2) / H - 0.5;
    // Where the arrows and the name of the piece go: beside it, and between it and the display
    const k = zoom / far, x = W * (pose.x + 0.5), page = host.parentElement!.style, reach = Math.min(Math.max(1.3 * k, 0.95 * k + 34 * rem), x - area.x0 - 22 * rem, area.x1 - x - 22 * rem);
    for (const [name, at] of [["x", x], ["y", H * (pose.y + 0.5) - (FLOAT - MIDDLE.y) * k], ["reach", reach], ["name", H * (pose.y + 0.5) + (MIDDLE.y - 0.67) * k]] as const) page.setProperty(`--stage-${name}`, `${at.toFixed(1)}px`);
    return true;
  }
    function draw(dt: number) {
    const seconds = performance.now() / 1000, move = ease(clamp(open / 0.82, 0, 1)), here = 1 - (1 - move) ** 1.6;
    track.u.time.value = u.time.value = still ? 0.4 : seconds; track.u.morph.value = clamp(open / 0.62, 0, 1); u.lit.value = ease(clamp((open - 0.16) / 0.5, 0, 1));
    track.u.opacity.value = 1 - 0.78 * ease(clamp((open - 0.45) / 0.55, 0, 1));
    if (still) u.made.value = 1; else if (goal && open > 0.55) u.made.value = Math.min(1, u.made.value + dt / 2.1); else if (!goal) u.made.value = Math.max(0, u.made.value - dt / 0.55);
    for (const p of ready.values()) {
      if (p === current) p.made.value = u.made.value; else p.made.value = still ? 0 : Math.max(0, p.made.value - dt / 0.5);
      if (p.made.value > 0.5) p.spin += dt * 0.2;
      p.here.visible = p.below.visible = p.made.value > 0; p.here.rotation.y = p.below.rotation.y = angle(p.spin);
    }
    dust.rotation.y = angle(current.spin); stand.position.y = mirror.position.y = FLOAT + (still ? 0 : 0.03 * Math.sin(seconds * 0.9));
    const k = 1 - Math.exp(-dt * 3); lean.x += (lean.tx - lean.x) * k; lean.y += (lean.ty - lean.y) * k;
    camera.position.set(T.MathUtils.lerp(START.x, MIDDLE.x + lean.x, here), T.MathUtils.lerp(START.y, MIDDLE.y + 0.12 + lean.y, here), T.MathUtils.lerp(START.z, pose.far, here));
    camera.lookAt(MIDDLE.x, T.MathUtils.lerp(START.y, MIDDLE.y, here), 0); camera.setViewOffset(W, H, -pose.x * here * W, -pose.y * here * H, W, H); camera.updateProjectionMatrix();
    above.visible = below.visible = floor.visible = u.lit.value > 0; mirror.visible = saving < 3 && !tall; // upright, the words stand where it would show
    renderer.render(scene, camera);
  }
  function tick(t: number) {
    frame = 0; if (dead || turned()) return;
    const real = last ? (t - last) / 1000 : 0.016, dt = Math.min(0.06, real); last = t;
    if (goal !== open) { open = clamp(open + (goal ? dt / 1.9 : -dt / 1.05), 0, 1); if (still) open = goal; }
    draw(dt);
    if (shown) { shown(); shown = undefined; }
    if (!open && !goal && closed) { closed(); closed = undefined; }
    // A slow device draws fewer points first, and the reflection of the shirt goes last.
    if (open === 1 && real < 0.5) { seen++; slow += real; if (seen === 40) { if (slow / seen > 0.024 && saving < 3) { saving++; measure(); } seen = slow = 0; } }
    if (open === 1 && !ahead) { ahead = true; beside(wanted); }
    if (!still) wake();
  }
  function wake() { if (!frame && !dead && !resting && !turned() && !document.hidden) frame = requestAnimationFrame(tick); }
  const pointer = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; lean.tx = (e.clientX / innerWidth - 0.5) * 0.5; lean.ty = (0.5 - e.clientY / innerHeight) * 0.22; };
  const back = () => { last = 0; wake(); };
  if (!still) addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("visibilitychange", back);
  const upright = onTurned(() => { if (!turned() && !dead) { measure(); back(); } });
  const ro = new ResizeObserver(() => { if (measure()) wake(); });
  if (pieces.length && !pieces.includes("shirt")) await show(pieces[0]);
  measure(); draw(0); // everything is prepared now, not at the moment it has to move
  above.visible = below.visible = floor.visible = true; renderer.compile(scene, camera); renderer.initTexture(walls); renderer.initTexture(ground);
  host.append(canvas); ro.observe(host); host.parentElement!.querySelectorAll(".hero, h1").forEach((e) => ro.observe(e)); // fonts arriving move the words

  return {
    /** Starts from the bare circuit and opens the room. `first` is called when the first picture is there. */
    open(first: () => void) { goal = 1; shown = first; wake(); },
    /** Folds the room back into the circuit, which then keeps running until the scene is disposed. */
    close(done: () => void) { goal = 0; closed = done; wake(); },
    /** Puts another piece on the display. */
    show,
    /** The list covers the room: draw nothing. */
    rest(on: boolean) { if (on === resting) return; resting = on; last = 0; if (on) { cancelAnimationFrame(frame); frame = 0; } else wake(); },
    dispose() {
      dead = true; cancelAnimationFrame(frame); ro.disconnect(); upright(); removeEventListener("pointermove", pointer); document.removeEventListener("visibilitychange", back); canvas.removeEventListener("webglcontextlost", fail);
      scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.LineSegments || o instanceof T.Points) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
      walls.dispose(); ground.dispose(); canvas.remove(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
