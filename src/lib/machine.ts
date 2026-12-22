import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { dataFlow, finder } from "./parts";
import type { Sky } from "./sky";
import { atmosphere } from "./weather";
import { ambience } from "./ambience";
import { inTower, shots, stops, type Shot } from "./journey";

export type Facts = { officers: number };
const FOV = 30, V = Math.tan(T.MathUtils.degToRad(FOV / 2));
const clamp = T.MathUtils.clamp, ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);

// Same finishes as model/kit.py: colour, metalness, roughness
const FINISH: Record<string, [T.ColorRepresentation, number, number]> = {
  white: ["#e3e9fa", 0, 0.42], ink: ["#11162b", 0, 0.45], blue: ["#2746b8", 0, 0.42], board: ["#ffffff", 0, 0.4], steel: ["#c6d0e6", 1, 0.3],
  shade: ["#59637a", 1, 0.42], gold: ["#cbd7f2", 1, 0.26], chip: ["#171c30", 0, 0.5], rubber: ["#aab6d2", 0, 0.7], silk: ["#d3dcf5", 0, 0.6],
  black: ["#1a2140", 0, 0.5], gunmetal: ["#b9c4dc", 1, 0.38], alu: ["#ccd5ea", 1, 0.3], smoke: ["#d3dcf5", 0, 0.28], keycap: ["#dde4f7", 0, 0.6],
  wall: ["#dce3f6", 0, 0.92], tile: ["#a0adca", 0, 0.38], wood: ["#d3dbee", 0, 0.5], oak: ["#b9c4de", 0, 0.55], slate: ["#141c46", 0, 0.8],
  chalk: ["#eff3ff", 0, 0.9], cork: ["#aebce2", 0, 0.95], paper: ["#e6ecfc", 0, 0.8], navy: ["#17246b", 0, 0.6], red: ["#2746b8", 0, 0.6],
  clay: ["#8e9be0", 0, 0.65], mustard: ["#d3dcf5", 0, 0.6], sky: ["#bcd2f7", 0, 1],
};
const GLOW: Record<string, [string, number]> = { glow_gold: ["#dfe7ff", 1.6], glow_blue: ["#b4ccff", 1.7], glow_white: ["#dfe7ff", 1.5], glow_lamp: ["#ffb566", 1.7] };

/** The rendered classroom seen from the computer, so metal and glass reflect the real room. */
function studio(renderer: T.WebGLRenderer, view: T.Texture, range: number) {
  const room = new T.Scene();
  const ball = new T.Mesh(new T.SphereGeometry(20, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, uniforms: { view: { value: view } },
    vertexShader: "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D view; varying vec3 d;
      void main() { vec3 n = normalize(d); vec3 c = texture2D(view, vec2(0.5 + atan(n.x, -n.z) / 6.2831853, 0.5 - asin(n.y) / 3.1415927)).rgb; gl_FragColor = vec4(c * c * ${range.toFixed(1)}, 1.0); }`,
  }));
  room.add(ball);
  const pmrem = new T.PMREMGenerator(renderer);
  const map = pmrem.fromScene(room, 0.01).texture;
  pmrem.dispose(); ball.geometry.dispose(); ball.material.dispose();
  return map;
}

/** Draws the classroom small and out of focus, the way a camera focused on the computer sees it. */
function backdrop(renderer: T.WebGLRenderer) {
  const make = () => new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 0 });
  const a = make(), b = make(); a.depthBuffer = true;
  const step = { value: new T.Vector2() }, map = { value: a.texture }, last = { value: 0 };
  const quad = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { map, step, last }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    // Round spread, brighter spots count more, like a lens
    fragmentShader: `uniform sampler2D map; uniform vec2 step; uniform float last; varying vec2 u;
      void main() { vec4 sum = vec4(0.0); float soft = 0.0, mask = texture2D(map, u).a; vec2 spread = step * mix(0.3, 1.0, mask); // the view outside stays sharper
        for (int i = 0; i < 28; i++) { float f = float(i) + 0.5, r = sqrt(f / 28.0), t = f * 2.3999632; vec4 s4 = texture2D(map, u + vec2(cos(t), sin(t)) * r * spread); vec3 c = min(s4.rgb, vec3(6.0)); float w = 1.0 + dot(c, vec3(0.3)); sum += vec4(c * w, w); soft += s4.a; }
        gl_FragColor = vec4(sum.rgb / sum.a, max(last, soft / 28.0)); }`,
  }));
  return {
    texture: a.texture,
    size(w: number, h: number) { a.setSize(w, h); b.setSize(w, h); },
    draw(scene: T.Scene, camera: T.Camera, blur: number, aspect: number) {
      const keep = scene.background; scene.background = null;
      camera.layers.set(1); renderer.setRenderTarget(a); renderer.clear(); renderer.render(scene, camera);
      for (const k of [1, 0.45]) {
        for (const [from, to, m] of [[a, b, k], [b, a, k * 0.5]] as const) { map.value = from.texture; last.value = k < 1 && to === a ? 1 : 0; step.value.set((blur * m) / aspect, blur * m); renderer.setRenderTarget(to); quad.render(renderer); }
      }
      renderer.setRenderTarget(null); camera.layers.set(0); scene.background = keep;
    },
    dispose() { a.dispose(); b.dispose(); (quad.material as T.Material).dispose(); quad.dispose(); },
  };
}

export async function mountMachine(host: HTMLElement, small: boolean, sky: Sky, fail: () => void) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor("#17246b");
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", fail);
  const textures = new T.TextureLoader();
  const size = small ? "-small" : "";
  const light = async (name: string) => {
    const t = await textures.loadAsync(`/model/${name}${size}.webp`);
    t.flipY = false; t.anisotropy = 4; t.channel = 0;
    return t;
  };
  const names = ["case", "board", "desk", "table", "set"];
  /** Room light and reflections for one time of day. The other one is fetched only when asked for. */
  const hour = async (dark: boolean) => {
    const [view, ...maps] = await Promise.all([textures.loadAsync(dark ? "/model/room-night.webp" : "/model/room.webp"), ...names.map((n) => light(`${n}-${dark ? "night" : "off"}`))]);
    view.flipY = false;
    const reflections = studio(renderer, view, dark ? 2 : 8); view.dispose();
    return { reflections, maps };
  };
  const [gltf, art, wood, chalk, first, ...maps] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/model/computer.glb"),
    textures.loadAsync(`/model/pcb${size}.webp`),
    textures.loadAsync("/model/wood.webp"), textures.loadAsync("/model/chalk.webp"),
    hour(sky.night > 0.5), ...names.map((n) => light(`${n}-on`)),
  ]);
  art.flipY = false; art.colorSpace = T.SRGBColorSpace; art.anisotropy = 8;

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.05, 120);
  const hours: Partial<Record<"day" | "night", typeof first>> = { [sky.night > 0.5 ? "night" : "day"]: first };
  scene.environment = first.reflections;
  const behind = backdrop(renderer); scene.background = behind.texture;
  scene.add(gltf.scene);
  const room = { value: 1 }, power = { value: 0 }, night = { value: sky.night > 0.5 ? 1 : 0 };
  const aim = { night: night.value }, outdoors = atmosphere(), { cloud, sun, shade } = outdoors.u;
  scene.add(outdoors.lens);
  let flash = 0, strike = 14;
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const dayMaps = names.map((_, i) => ({ value: hours.day?.maps[i] ?? blank })), nightMaps = names.map((_, i) => ({ value: hours.night?.maps[i] ?? blank }));
  const air = ambience(scene, small, wood, chalk, outdoors.u.wet);

  /** Standard material lit by the baked maps, with reflections held back where no light reaches. */
  const lit = (finish: string, group: string) => {
    const [color, metalness, roughness] = (FINISH[finish] ?? FINISH.white);
    const i = names.indexOf(group), indoors = group === "table" || group === "set";
    const m = new T.MeshStandardMaterial({ color, metalness, roughness, lightMap: maps[i], map: finish === "board" ? art : null });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { dayMap: dayMaps[i], nightMap: nightMaps[i], room, power, night, cloud, sun, shade });
      shader.fragmentShader = `uniform sampler2D dayMap, nightMap; uniform float room, power, night, cloud; uniform vec3 sun, shade;\n${shader.fragmentShader}`.replace("#include <lights_fragment_maps>", `
        vec3 day = texture2D(dayMap, vLightMapUv).rgb, dark = texture2D(nightMap, vLightMapUv).rgb, own = texture2D(lightMap, vLightMapUv).rgb;
        // Clouds spread the sunlight: bright patches flatten into even light.
        day *= day * 1.6; day = day / (1.0 + 0.8 * cloud * dot(day, vec3(0.333)));
        day *= mix(shade, sun, smoothstep(0.35, 1.1, dot(day, vec3(0.333)))) * (1.0 - night);
        vec3 baked = (day + dark * dark * 0.8 * night) * room + own * own * 3.0 * power;
        irradiance += baked * PI;
        float reach = clamp(dot(baked, vec3(0.45, 0.45, 0.3)) * 1.7, 0.03, 1.0);
        radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * mix(vec3(1.0), sun, 0.75 * (1.0 - night)) * reach + baked * 0.4 * metalnessFactor;`);
      if (indoors) air.surface(shader, finish);
    };
    m.customProgramCacheKey = () => (indoors ? `room-${finish}` : "baked");
    return m;
  };
  const cache = new Map<string, T.Material>();
  const once = (key: string, make: () => T.Material) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key)!; };
  const glows: { name: string; m: T.MeshBasicMaterial; color: T.Color }[] = [];
  const spin: { o: T.Object3D; speed: number }[] = [];
  const screens: Record<string, T.MeshBasicMaterial> = {};
  let drive: T.Object3D | undefined;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    // Exported pieces are "group" or "group_1", "group_2" when they hold several finishes.
    if (/^g?fan\d$|^rotor\d$|^gfan\d$/.test(o.name)) spin.push({ o, speed: o.name[0] === "g" ? 7 : 5 });
    if (o.name === "drive") drive = o;
    if (!(o instanceof T.Mesh)) return;
    const finish = (o.material as T.Material).name;
    let root: T.Object3D = o;
    while (root.parent && root.parent !== gltf.scene) root = root.parent;
    const group = root.name;
    if (group === "set") o.layers.set(1);
    const g = o.geometry as T.BufferGeometry;
    if (finish.startsWith("glow")) {
      const m = new T.MeshBasicMaterial(); glows.push({ name: finish === "glow_lamp" ? "lamp" : group, m, color: new T.Color(GLOW[finish][0]).multiplyScalar(GLOW[finish][1]) }); o.material = m;
    } else if (finish === "sky") {
      o.material = outdoors.pane;
    } else if (finish === "screen") {
      o.material = screens[group] = new T.MeshBasicMaterial({ toneMapped: false });
    } else if (names.includes(group)) {
      const m = once(`${group}:${finish}`, () => lit(finish, group)) as T.MeshStandardMaterial;
      // The board carries artwork coordinates first and light coordinates second.
      if (m.lightMap && g.attributes.uv1) maps[names.indexOf(group)].channel = 1;
      o.material = m;
    } else {
      o.material = once(`free:${finish}`, () => { const [color, metalness, roughness] = (FINISH[finish] ?? FINISH.white); return new T.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.75 }); });
    }
  });

  // Side glass
  const glass = new T.Mesh(new T.PlaneGeometry(4.34, 4.8), new T.MeshStandardMaterial({ color: "#20242c", roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.1 }));
  glass.position.copy(inTower(0, -1.17, 2.72)); glass.rotation.y = -0.34; scene.add(glass);

  // ----- monitor and pump displays -----
  const display = (w: number, h: number, key: string) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = 8;
    screens[key].map = map; return { c: c.getContext("2d")!, map };
  };
  const big = display(small ? 1280 : 1920, small ? 720 : 1080, "screen_monitor"), dial = display(256, 256, "screen_pump");
  const font = (px: number, weight = 650) => `${weight} ${px}px "Sofia Sans Semi Condensed Variable", sans-serif`;
  let facts: Facts = { officers: 17 }, drawn = "", dialState = "";
  // Starting up: black screen, the logo with a ring of turning dots, then the desktop.
  const BOOT = 5, HANDOVER = 4.6, logo = new Image();
  logo.src = "/logo.webp";
  let boot = 0, painted = 0;
  function paintScreens() {
    const state = boot <= 0 ? "off" : boot < BOOT ? "boot" : "on", key = `${state}${facts.officers}`;
    if (state === "boot" ? clock - painted < 1 / 30 : key === drawn) return;
    painted = clock; drawn = key;
    const { c } = big, W = c.canvas.width, u = W / 1920;
    c.setTransform(u, 0, 0, u, 0, 0); c.globalAlpha = 1;
    c.fillStyle = "#04060f"; c.fillRect(0, 0, 1920, 1080);
    const desktop = state === "on" ? 1 : clamp((boot - 4.4) / 0.6, 0, 1), shown = clamp((boot - 0.5) / 0.6, 0, 1) * clamp((4.4 - boot) / 0.35, 0, 1);
    if (desktop) {
      c.globalAlpha = desktop;
      const g = c.createRadialGradient(700, 300, 0, 700, 300, 1700); g.addColorStop(0, "#2340a4"); g.addColorStop(1, "#111b52");
      c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
    }
    // The logo stays until the page's own logo takes over and flies to the corner.
    if (state === "boot" && boot < HANDOVER && logo.complete && logo.naturalWidth) { c.globalAlpha = clamp((boot - 0.5) / 0.6, 0, 1); c.drawImage(logo, 720, 200, 480, 480); }
    if (state === "boot" && shown) {
      c.globalAlpha = shown;
      c.fillStyle = "#eff3ff";
      for (let i = 0; i < 6; i++) { // the dots chase each other: quick over the top, slow at the bottom
        const t = boot - 1 - i * 0.11, turn = (t / 1.9) % 1;
        if (t < 0) continue;
        const angle = (turn * 2 - Math.sin(turn * 4 * Math.PI) / (4 * Math.PI) * 1.6) * 2 * Math.PI + Math.PI / 2;
        c.beginPath(); c.arc(960 + Math.cos(angle) * 48, 840 + Math.sin(angle) * 48, 7.5, 0, 7); c.fill();
      }
    }
    big.map.needsUpdate = true;
    if (dialState === key) return;
    dialState = key;
    const d = dial.c; d.fillStyle = state === "off" ? "#050607" : "#17246b"; d.fillRect(0, 0, 256, 256);
    if (state !== "off") { d.textAlign = "center"; d.fillStyle = "#eff3ff"; d.font = font(104, 700); d.fillText(`${facts.officers}`, 128, 146); d.fillStyle = "#c9d3fb"; d.font = font(25); d.fillText("officers", 128, 184); }
    dial.map.needsUpdate = true;
  }

  // ----- journey -----
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  type Key = { y: number; shot: Shot; rest: boolean };
  let keys: Key[] = [], marks: Record<string, [number, number]> = {}, W = 1, H = 1, tall = false, end = 1;
  const pose = (s: Shot) => {
    const [x, y, w, h] = tall ? s.tall : s.wide, a = W / H;
    const d = Math.max(s.size[0] / (2 * V * a * w), s.size[1] / (2 * V * h));
    return [...s.at.toArray(), ...s.from.clone().multiplyScalar(d).toArray(), x + w / 2 - 0.5, y + h / 2 - 0.5, s.dim, s.light];
  };
  let poses: number[][] = [], slopes: number[][] = [];
  let menu = false, far = 0, whole: number[] = [], spots: ((s: Record<string, [number, number]>) => void) | undefined;
  function measure() {
    marks = {};
    for (const el of document.querySelectorAll<HTMLElement>("[data-part]")) {
      if (!el.offsetHeight) continue; // the travel gap is hidden with reduced motion
      const box = (el.closest(".pin-spacer") ?? el).getBoundingClientRect(), top = box.top + scrollY;
      marks[el.dataset.part!] = [top, Math.max(top + 1, top + box.height - innerHeight)];
    }
    end = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    keys = stops.map((s) => { const [a, b] = marks[s.part] ?? [0, 1]; return { y: Math.min(end, a + (b - a) * s.at), shot: shots[(tall && s.tall) || s.shot], rest: !!s.rest }; });
    for (let i = 1; i < keys.length; i++) keys[i].y = Math.max(keys[i].y, keys[i - 1].y + 1);
    poses = keys.map((k) => pose(k.shot)); whole = pose(shots.overview);
    slopes = poses.map((p, i) => p.map((_, j) => keys[i].rest || !poses[i - 1] || !poses[i + 1] ? 0 : (poses[i + 1][j] - poses[i - 1][j]) / (keys[i + 1].y - keys[i - 1].y)));
  }
  const through = (part: string, y: number) => { const [a, b] = marks[part] ?? [0, 1]; return (y - a) / (b - a); };
  const now = new Array<number>(10).fill(0);
  function locate(y: number) {
    let i = 0;
    while (i < keys.length - 2 && y > keys[i + 1].y) i++;
    const span = keys[i + 1].y - keys[i].y, t = clamp((y - keys[i].y) / span, 0, 1), t2 = t * t, t3 = t2 * t;
    for (let j = 0; j < 10; j++)
      now[j] = (2 * t3 - 3 * t2 + 1) * poses[i][j] + (t3 - 2 * t2 + t) * span * slopes[i][j] + (3 * t2 - 2 * t3) * poses[i + 1][j] + (t3 - t2) * span * slopes[i + 1][j];
  }

  let at = scrollY, frame = 0, last = 0, clock = 0, dead = false, ratio = Math.min(devicePixelRatio, small ? 1.75 : 2), slow = 0, seen = 0;
  const look = new T.Vector3(), rest = drive?.position.clone(), way = new T.Vector3(0, 1, 0);
  const find = finder(camera), flow = dataFlow(scene, small);
  // A soft lamp that lights the part under the pointer and flashes when it is pressed.
  const lamp = new T.PointLight("#c4d3ff", 0, 3.2, 1.6), hint = Object.assign(document.createElement("p"), { className: "hint" });
  hint.setAttribute("aria-hidden", "true"); document.body.append(hint); scene.add(lamp);
  let mouse: [number, number] | undefined, held: ReturnType<typeof find>, beat = 0, rush = 0, hop = 0, origin: number[] = [];
  const front = inTower(0, -1, 0).sub(inTower(0, 0, 0));
  const nudge = { x: 0, y: 0, tx: 0, ty: 0 };
  const root = document.documentElement.style, corner = new T.Vector3();
  function draw(dt: number) {
    let y = at;
    if (still.matches) { // No travel: cut to the part whose section is on screen.
      const part = [...stops].reverse().find((s) => s.part !== "inside" && scrollY >= (marks[s.part]?.[0] ?? 0) - innerHeight * 0.5) ?? stops[0];
      y = part.part === "top" ? 0 : keys[stops.findIndex((s) => s.part === part.part)].y;
    }
    locate(y);
    if (hop > 0) { // fly straight from the last view to a part far away, in a gentle arc
      hop = Math.max(0, hop - dt / 1.5);
      const left = ease(hop), swing = Math.sin(left * Math.PI) * 1.6;
      for (let j = 0; j < 10; j++) now[j] += (origin[j] - now[j]) * left;
      now[3] += front.x * swing; now[4] += front.y * swing; now[5] += front.z * swing;
    }
    far = still.matches ? +menu : clamp(far + (menu ? dt : -dt) * 1.1, 0, 1);
    const away = ease(far);
    if (away) for (let j = 0; j < 10; j++) now[j] += (whole[j] - now[j]) * away;
    const on = still.matches ? 1 : Math.max(far, ease(clamp((through("top", y) - 0.5) / 0.12, 0, 1)));
    // It starts with the power button, waits for the camera to face the screen, and is done once you have moved past it.
    const arrived = through("about", y);
    boot = still.matches || far > 0.5 || arrived > 1.02 ? BOOT : !on ? 0 : boot >= BOOT ? boot : Math.min(boot + dt, arrived > -0.04 && !hop ? BOOT : 0.5);
    document.documentElement.classList.toggle("booting", boot > 0 && boot < HANDOVER && !still.matches);
    const near = (v: number, to: number, speed: number) => (still.matches ? to : v + clamp(to - v, -dt * speed, dt * speed));
    night.value = near(night.value, aim.night, 0.6);
    const lit = night.value > 0.5 ? hours.night : hours.day;
    if (lit) scene.environment = lit.reflections;
    // Far lightning: a soft glow now and then, never a strobe, and none with reduced motion.
    if (sky.storm && !still.matches && clock > strike) { flash = 1; strike = clock + 14 + Math.random() * 18; }
    flash = Math.max(0, flash - dt * 0.9);
    outdoors.update(sky, still.matches ? 20 : clock, still.matches ? 1 : 1 - Math.exp(-dt * 1.5), flash, night.value, behind.texture, W / H);
    scene.environmentIntensity = T.MathUtils.lerp(0.25 + 0.75 * Math.min(1.1, (shade.value.r + shade.value.g + shade.value.b) / 2.4), 1, night.value);
    air.weather(night.value, outdoors.look.beam, outdoors.look.sun);
    power.value = on; renderer.toneMappingExposure = (outdoors.look.exposure + 0.22 * flash) * T.MathUtils.lerp(now[9], 1, night.value * 0.5);
    room.value = 1 - 0.12 * on * clamp(1 - through("join", y) , 0, 1);
    look.set(now[0], now[1], now[2]);
    camera.position.set(now[3], now[4], now[5]);
    const d = camera.position.length();
    const drift = still.matches ? 0 : d * 0.006; // the camera is never quite still
    const reach = T.MathUtils.lerp(0.4, 1, T.MathUtils.smoothstep(d, 5, 16)); // wide views swing around the desk, close ones only lean
    camera.position.x += nudge.x * d * reach + Math.sin(clock * 0.45) * drift; camera.position.y += nudge.y * d * reach + Math.sin(clock * 0.6 + 1) * drift; camera.position.setLength(d).add(look);
    camera.lookAt(look);
    camera.setViewOffset(W, H, -now[6] * W, -now[7] * H, W, H);
    if (away && spots) {
      camera.updateMatrixWorld();
      spots(Object.fromEntries(Object.entries({ about: shots.monitor.at, join: shots.port.at, work: shots.memory.at, officers: shots.cpu.at, announcements: shots.network.at, files: shots.storage.at }).map(([k, v]) => { corner.copy(v).project(camera); return [k, [(corner.x + 1) / 2 * W, (1 - corner.y) / 2 * H]]; })));
    }
    root.setProperty("--dim", now[8].toFixed(3));

    // Memory lights one stick per item, the network card blinks, storage flickers.
    const step = through("work", y) < -0.4 || through("work", y) > 1.4 ? 9 : clamp(Math.floor(through("work", y) * 3), 0, 2);
    for (const g of glows) {
      const n = +g.name.slice(-1);
      let k = on;
      if (g.name.startsWith("glow_ram")) k *= step === 9 || n === step || (step === 2 && n === 3) ? 1 : 0.4;
      if (!still.matches && g.name.startsWith("glow_net")) k *= Math.sin(clock * (n ? 13 : 7) + n) > -0.2 ? 1 : 0.1;
      if (!still.matches && g.name === "glow_ssd") k *= Math.sin(clock * 17) * Math.sin(clock * 5) > 0 ? 1 : 0.15;
      if (g.name === "lamp") k = night.value; // the desk lamp comes on by itself at night
      g.m.color.copy(g.color).multiplyScalar(k).addScalar(g.name === "lamp" ? 0.35 * (1 - k) : 0.02);
    }
    if (!still.matches) for (const s of spin) s.o.rotateZ(s.speed * (on + rush * 4) * dt);
    rush = Math.max(0, rush - dt * 0.35); beat = Math.max(0, beat - dt * 1.6);
    lamp.intensity += ((held ? 2.5 : 0) + beat * 18 - lamp.intensity) * Math.min(1, dt * 9);
    flow.update(clock, still.matches ? 0 : on);
    // Checked on every frame, because the parts also move under a resting pointer.
    const was = held;
    held = mouse && !menu && !hop ? find(...mouse) : undefined;
    if (held?.id !== was?.id) { document.documentElement.classList.toggle("on-part", !!held); hint.classList.toggle("show", !!held); if (held) { hint.textContent = held.label; lamp.position.copy(held.at); } }
    if (held && mouse) hint.style.translate = `${Math.min(mouse[0] + 18, innerWidth - 230)}px ${mouse[1] + 20}px`;
    paintScreens();
    if (drive && rest) {
      const plug = still.matches ? 1 : ease(clamp((through("join", y) + 0.15) / 0.75, 0, 1));
      drive.position.copy(rest).addScaledVector(way, -1.38 * plug);
      drive.visible = through("join", y) > -1.2;
    }
    const inside = ease(clamp((through("inside", y) - 0.1) / 0.5, 0, 1)) * (1 - ease(clamp((through("join", y) + 0.7) / 0.6, 0, 1)));
    (glass.material as T.MeshStandardMaterial).opacity = 0.2 * (1 - inside); glass.visible = inside < 0.99;

    // The page sets its About text inside the monitor, so it needs the monitor's place on screen.
    const a = Math.abs(through("about", y) - 0.5) < 1.5;
    if (a) {
      camera.updateMatrixWorld();
      const q = shots.monitor.at; corner.set(q.x - 2.92, q.y + 1.6425, q.z).project(camera);
      const l = (corner.x + 1) / 2, tp = (1 - corner.y) / 2; corner.set(q.x + 2.92, q.y - 1.6425, q.z).project(camera);
      for (const [k, v] of [["--sx", l * W], ["--sy", tp * H], ["--sw", ((corner.x + 1) / 2 - l) * W], ["--sh", ((1 - corner.y) / 2 - tp) * H]] as const) root.setProperty(k, `${v.toFixed(1)}px`);
      root.setProperty("--logo", (((corner.x + 1) / 2 - l) * W * 0.25 / 68).toFixed(3));
    }
    air.update(still.matches ? 20 : clock, H * ratio);
    // Blur grows as the camera moves close to a part.
    const focus = camera.position.distanceTo(look);
    behind.draw(scene, camera, clamp(0.42 * (1 / focus - 1 / (focus + 9)), 0.002, 0.045), W / H);
    renderer.render(scene, camera);
  }
  function tick(t: number) {
    frame = 0;
    if (dead) return;
    const dt = Math.min(0.1, last ? (t - last) / 1000 : 0.016); last = t; clock += dt;
    if (!still.matches && !far && !hop && Math.abs(scrollY - at) > innerHeight * 2.5) { origin = [...now]; hop = 1; at = scrollY; }
    at = still.matches || far > 0.9 ? scrollY : T.MathUtils.lerp(at, scrollY, 1 - Math.exp(-dt * 9));
    if (Math.abs(at - scrollY) < 0.4) at = scrollY;
    const k = 1 - Math.exp(-dt * 3.2); nudge.x += (nudge.tx - nudge.x) * k; nudge.y += (nudge.ty - nudge.y) * k;
    draw(dt);
    // Slow device: lower the resolution step by step until it keeps up.
    if (dt < 0.1 && !document.hidden) { seen++; slow += dt; if (seen === 40) { if (slow / 40 > 0.026 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); resize(); } seen = slow = 0; } }
    if (!still.matches) wake();
  }
  function wake() { if (!frame && !dead && !document.hidden) frame = requestAnimationFrame(tick); }
  function resize() {
    W = host.clientWidth; H = host.clientHeight; tall = W / H < 1;
    if (!W || !H) return;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); behind.size(Math.round(W * ratio / 2), Math.round(H * ratio / 2)); camera.aspect = W / H; camera.updateProjectionMatrix();
    measure(); wake();
  }
  const pointer = (e: PointerEvent) => { if (e.pointerType !== "mouse" || still.matches) return; nudge.tx = (e.clientX / innerWidth - 0.5) * 0.34; nudge.ty = (e.clientY / innerHeight - 0.5) * -0.16; wake(); };
  const idle = (e: Event) => menu || !!(e.target as HTMLElement).closest?.("a, button, dialog, input, .officer");
  const over = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; mouse = idle(e) ? undefined : [e.clientX, e.clientY]; wake(); };
  const press = (e: MouseEvent) => {
    if (idle(e) || getSelection()?.toString()) return;
    const part = find(e.clientX, e.clientY);
    if (!part) return;
    lamp.position.copy(part.at); beat = 1; wake();
    if (!part.go) { rush = 1; return; }
    mouse = undefined;
    document.querySelector<HTMLAnchorElement>(part.go === "power" ? ".on-button" : `[data-part-link="${part.go}"]`)?.click();
  };
  addEventListener("pointermove", over, { passive: true }); addEventListener("click", press);
  const shown = () => { last = 0; wake(); };
  addEventListener("scroll", wake, { passive: true }); addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("visibilitychange", shown); still.addEventListener("change", resize);
  const ro = new ResizeObserver(resize); ro.observe(host); ro.observe(document.body);
  await document.fonts.ready;
  if (host.isConnected) host.append(canvas);
  resize();
  renderer.compile(scene, camera);

  return {
    setFacts(f: Facts) { facts = f; wake(); },
    /** Pulls back to the whole computer and reports where each part is on screen. */
    setOverview(show: boolean, report: typeof spots) { menu = show; spots = report; wake(); },
    /** Moves the room to another time or weather. Dawn and dusk mix both sets of light. */
    async setSky(next: Sky) {
      sky = next;
      const need = (key: "day" | "night") => async () => {
        if (hours[key]) return;
        const h = await hour(key === "night"); if (dead || hours[key]) return;
        hours[key] = h; (key === "night" ? nightMaps : dayMaps).forEach((u, i) => { u.value = h.maps[i]; });
      };
      if (next.night > 0) await need("night")();
      if (next.night < 1) await need("day")();
      aim.night = sky.night; wake();
    },
    dispose() {
      dead = true; cancelAnimationFrame(frame); ro.disconnect();
      removeEventListener("pointermove", over); removeEventListener("click", press); hint.remove(); flow.dispose(); document.documentElement.classList.remove("on-part", "booting");
      removeEventListener("scroll", wake); removeEventListener("pointermove", pointer); document.removeEventListener("visibilitychange", shown); still.removeEventListener("change", resize);
      scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.Points) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
      [...air.textures, art, ...maps, big.map, dial.map, blank, ...Object.values(hours).flatMap((h) => [h.reflections, ...h.maps])].forEach((t) => t.dispose());
      behind.dispose(); canvas.remove(); renderer.dispose();
    },
  };
}
