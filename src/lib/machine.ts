import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import type { Sky } from "./sky";
import { atmosphere } from "./weather";
import { ambience } from "./ambience";
import { inTower, shots, stops, type Shot } from "./journey";

export type Facts = { officers: number; news: number; files: number };
const FOV = 30, V = Math.tan(T.MathUtils.degToRad(FOV / 2));
const clamp = T.MathUtils.clamp, ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);

// Same finishes as model/kit.py: colour, metalness, roughness
const FINISH: Record<string, [T.ColorRepresentation, number, number]> = {
  black: ["#2a2c30", 0, 0.45], gunmetal: ["#7b8087", 1, 0.4], alu: ["#c6c9cd", 1, 0.32], steel: ["#cdd2dc", 1, 0.3], shade: ["#4c4f55", 1, 0.42], smoke: ["#4a4e55", 0, 0.35],
  keycap: ["#33363b", 0, 0.6], ink: ["#1a1b1e", 0, 0.42], white: ["#e7eaf1", 0, 0.36], blue: ["#2746a8", 0, 0.45], board: ["#ffffff", 0, 0.42], gold: ["#d6b16f", 1, 0.3],
  chip: ["#1b1c1f", 0, 0.5], rubber: ["#1a1a1b", 0, 0.75], silk: ["#dfe5ff", 0, 0.5],
  // Classroom
  wall: ["#d6d0c4", 0, 0.9], tile: ["#a39c90", 0, 0.4], wood: ["#a5794f", 0, 0.45], oak: ["#6e4d35", 0, 0.5], slate: ["#2a2c2f", 0, 0.8], chalk: ["#e6e3da", 0, 0.9], cork: ["#a08058", 0, 0.95], paper: ["#e6e0d2", 0, 0.8],
  navy: ["#2d3a52", 0, 0.6], red: ["#7c3b33", 0, 0.6], clay: ["#9a6650", 0, 0.7], mustard: ["#a5853f", 0, 0.6],
};
const GLOW: Record<string, [string, number]> = { glow_gold: ["#dfe7ff", 1.6], glow_blue: ["#b4ccff", 1.7], glow_white: ["#dfe7ff", 1.5] };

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
  const step = { value: new T.Vector2() }, map = { value: a.texture };
  const quad = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { map, step }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    // Round spread, brighter spots count more, like a lens
    fragmentShader: `uniform sampler2D map; uniform vec2 step; varying vec2 u;
      void main() { vec4 sum = vec4(0.0); float soft = 0.0, mask = texture2D(map, u).a; vec2 spread = step * mix(0.3, 1.0, mask); // the view outside stays sharper
        for (int i = 0; i < 28; i++) { float f = float(i) + 0.5, r = sqrt(f / 28.0), t = f * 2.3999632; vec4 s4 = texture2D(map, u + vec2(cos(t), sin(t)) * r * spread); vec3 c = min(s4.rgb, vec3(6.0)); float w = 1.0 + dot(c, vec3(0.3)); sum += vec4(c * w, w); soft += s4.a; }
        gl_FragColor = vec4(sum.rgb / sum.a, soft / 28.0); }`,
  }));
  return {
    texture: a.texture,
    size(w: number, h: number) { a.setSize(w, h); b.setSize(w, h); },
    draw(scene: T.Scene, camera: T.Camera, blur: number, aspect: number) {
      const keep = scene.background; scene.background = null;
      camera.layers.set(1); renderer.setRenderTarget(a); renderer.clear(); renderer.render(scene, camera);
      for (const k of [1, 0.45]) {
        for (const [from, to, m] of [[a, b, k], [b, a, k * 0.5]] as const) { map.value = from.texture; step.value.set((blur * m) / aspect, blur * m); renderer.setRenderTarget(to); quad.render(renderer); }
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
  let paned = false;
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
      const m = new T.MeshBasicMaterial(); glows.push({ name: group, m, color: new T.Color(GLOW[finish][0]).multiplyScalar(GLOW[finish][1]) }); o.material = m;
    } else if (finish === "sky") {
      o.material = outdoors.pane; paned = true;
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

  if (!paned) { const w = new T.Mesh(new T.PlaneGeometry(9.4, 13.3), outdoors.pane); w.position.set(10.3, 7.85, -8.6); w.layers.set(1); scene.add(w); } // TEMP window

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
  let facts: Facts = { officers: 17, news: 0, files: 0 }, drawn = "";
  function paintScreens(p: number) {
    const lines = Math.floor(clamp((p - 0.2) / 0.5, 0, 1) * 6), state = p < 0.12 ? "off" : p < 0.8 ? `boot${lines}` : "on";
    const key = `${state}${JSON.stringify(facts)}`;
    if (key === drawn) return;
    drawn = key;
    const { c } = big, W = c.canvas.width, u = W / 1920;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = state === "off" ? "#050607" : state === "on" ? "#17246b" : "#0d1640"; c.fillRect(0, 0, W, c.canvas.height); c.scale(u, u);
    if (state.startsWith("boot")) {
      c.fillStyle = "#c9d3fb"; c.font = font(150, 700); c.fillText("Starting up", 120, 260);
      c.fillStyle = "#eff3ff"; c.font = font(50, 500);
      [`Processor: ${facts.officers} officers`, "Memory: Learn, Build, Lead", `Network: ${facts.news} announcements`, `Storage: ${facts.files} files`, "USB: ready to join", "All parts working"].slice(0, lines).forEach((t, i) => c.fillText(t, 120, 420 + i * 88));
    } else if (state === "on") {
      c.fillStyle = "#1b2b7c"; for (let i = 0; i < 12; i += 2) c.fillRect(i * 160, 0, 160, 1080);
      c.fillStyle = "#eff3ff"; c.fillRect(0, 0, 1920, 84); c.fillStyle = "#17246b"; c.font = font(38); c.fillText("MPC - ACEL", 60, 56); c.textAlign = "right"; c.fillText("Alliance of Computer Engineering Leaders", 1860, 56); c.textAlign = "left";
      c.fillStyle = "#c9d3fb"; c.fillRect(0, 1056, 1920, 24);
    }
    big.map.needsUpdate = true;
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
    poses = keys.map((k) => pose(k.shot));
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
  const nudge = { x: 0, y: 0, tx: 0, ty: 0 };
  const root = document.documentElement.style, corner = new T.Vector3();
  function draw(dt: number) {
    let y = at;
    if (still.matches) { // No travel: cut to the part whose section is on screen.
      const part = [...stops].reverse().find((s) => s.part !== "inside" && scrollY >= (marks[s.part]?.[0] ?? 0) - innerHeight * 0.5) ?? stops[0];
      y = part.part === "top" ? 0 : keys[stops.findIndex((s) => s.part === part.part)].y;
    }
    locate(y);
    const on = still.matches ? 1 : ease(clamp((through("top", y) - 0.5) / 0.12, 0, 1)), boot = still.matches ? 1 : clamp((through("top", y) - 0.55) / 0.45, 0, 1);
    const near = (v: number, to: number, speed: number) => (still.matches ? to : v + clamp(to - v, -dt * speed, dt * speed));
    night.value = near(night.value, aim.night, 0.6);
    const lit = night.value > 0.5 ? hours.night : hours.day;
    if (lit) scene.environment = lit.reflections;
    // Far lightning: a soft glow now and then, never a strobe, and none with reduced motion.
    if (sky.storm && !still.matches && clock > strike) { flash = 1; dispatchEvent(new Event("thunder")); strike = clock + 14 + Math.random() * 18; }
    flash = Math.max(0, flash - dt * 0.9);
    outdoors.update(sky, still.matches ? 20 : clock, still.matches ? 1 : 1 - Math.exp(-dt * 1.5), flash, night.value, behind.texture, W / H);
    air.weather(night.value, outdoors.look.beam, outdoors.look.sun);
    power.value = on; renderer.toneMappingExposure = (outdoors.look.exposure + 0.22 * flash) * T.MathUtils.lerp(now[9], 1, night.value * 0.5);
    room.value = 1 - 0.12 * on * clamp(1 - through("join", y) , 0, 1);
    look.set(now[0], now[1], now[2]);
    camera.position.set(now[3], now[4], now[5]);
    const d = camera.position.length();
    camera.position.x += nudge.x * d; camera.position.y += nudge.y * d; camera.position.setLength(d).add(look);
    camera.lookAt(look);
    camera.setViewOffset(W, H, -now[6] * W, -now[7] * H, W, H);
    root.setProperty("--dim", now[8].toFixed(3));

    // Memory lights one stick per item, the network card blinks, storage flickers.
    const step = through("work", y) < -0.4 || through("work", y) > 1.4 ? 9 : clamp(Math.floor(through("work", y) * 3), 0, 2);
    for (const g of glows) {
      const n = +g.name.slice(-1);
      let k = on;
      if (g.name.startsWith("glow_ram")) k *= step === 9 || n === step || (step === 2 && n === 3) ? 1 : 0.4;
      if (!still.matches && g.name.startsWith("glow_net")) k *= Math.sin(clock * (n ? 13 : 7) + n) > -0.2 ? 1 : 0.1;
      if (!still.matches && g.name === "glow_ssd") k *= Math.sin(clock * 17) * Math.sin(clock * 5) > 0 ? 1 : 0.15;
      g.m.color.copy(g.color).multiplyScalar(k).addScalar(0.02);
    }
    if (!still.matches) for (const s of spin) s.o.rotateZ(s.speed * on * dt);
    paintScreens(boot);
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
    at = still.matches ? scrollY : T.MathUtils.lerp(at, scrollY, 1 - Math.exp(-dt * 9));
    if (Math.abs(at - scrollY) < 0.4) at = scrollY;
    const k = 1 - Math.exp(-dt * 5); nudge.x += (nudge.tx - nudge.x) * k; nudge.y += (nudge.ty - nudge.y) * k;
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
  const pointer = (e: PointerEvent) => { if (e.pointerType !== "mouse" || still.matches) return; nudge.tx = (e.clientX / innerWidth - 0.5) * -0.05; nudge.ty = (e.clientY / innerHeight - 0.5) * 0.035; wake(); };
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
      removeEventListener("scroll", wake); removeEventListener("pointermove", pointer); document.removeEventListener("visibilitychange", shown); still.removeEventListener("change", resize);
      scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.Points) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
      [...air.textures, art, ...maps, big.map, dial.map, blank, ...Object.values(hours).flatMap((h) => [h.reflections, ...h.maps])].forEach((t) => t.dispose());
      behind.dispose(); canvas.remove(); renderer.dispose();
    },
  };
}
