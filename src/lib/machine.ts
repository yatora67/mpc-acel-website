import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { dataFlow, traveller, finder } from "./parts";
import { about, work } from "./content";
import { route, sections, type SectionId } from "./sections";
import { clockText, dayText, weatherText, type Sky } from "./sky";
import { atmosphere } from "./weather";
import { ambience } from "./ambience";
import { circuit, DARK } from "./circuit";
import { lights } from "./lights";
import type { Decor } from "./decor";
import { holidayNow } from "./holidays";
import { inTower, shots, stops, type Shot, type Stop, spot } from "./journey";
import { FOV, opening as firstView, readRoom, unit } from "./opening";
import { onTurned, turned } from "./upright";

/** What the parts react to. */
export type Facts = { officers: number; net: "ask" | "ok" | "fail" };
const MODEL = 2_120_000; // unpacked size of computer.glb, only for the loading picture
const V = Math.tan(T.MathUtils.degToRad(FOV / 2));
const clamp = T.MathUtils.clamp, ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);

// Same finishes as model/kit.py: colour, metalness, roughness
const FINISH: Record<string, [T.ColorRepresentation, number, number]> = {
  white: ["#dce5fc", 0, 0.42], ink: ["#11162b", 0, 0.45], blue: ["#2746b8", 0, 0.42], board: ["#ffffff", 0, 0.4], steel: ["#c6d0e6", 1, 0.3],
  shade: ["#59637a", 1, 0.42], gold: ["#cbd7f2", 1, 0.26], chip: ["#171c30", 0, 0.5], rubber: ["#aab6d2", 0, 0.7], silk: ["#d3dcf5", 0, 0.6],
  black: ["#1a2140", 0, 0.5], gunmetal: ["#b9c4dc", 1, 0.38], alu: ["#ccd5ea", 1, 0.3], smoke: ["#d3dcf5", 0, 0.28], keycap: ["#dde4f7", 0, 0.6],
  wall: ["#dce3f6", 0, 0.92], tile: ["#a0adca", 0, 0.38], wood: ["#d3dbee", 0, 0.5], oak: ["#b9c4de", 0, 0.55], slate: ["#141c46", 0, 0.8],
  chalk: ["#eff3ff", 0, 0.9], cork: ["#aebce2", 0, 0.95], paper: ["#e6ecfc", 0, 0.8], navy: ["#17246b", 0, 0.6], red: ["#3552b4", 0, 0.6],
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

/**
 * The classroom out of focus, the way a camera focused on the computer sees it. Drawn anew on every frame:
 * keeping a picture for several frames saves time but shows as stutter or flicker as soon as the camera moves.
 */
function backdrop(renderer: T.WebGLRenderer) {
  const make = (samples: number) => new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples });
  const sharp = make(4), half = make(0), soft = make(0); sharp.depthBuffer = true; // smooth edges, so bright spots do not blink while they move
  const step = { value: new T.Vector2() }, map = { value: sharp.texture }, last = { value: 0 }, turn = { value: 0 };
  const blurred = (taps: number) => new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { map, step, last, turn }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    // Round spread, brighter spots count more, like a lens
    fragmentShader: `uniform sampler2D map; uniform vec2 step; uniform float last, turn; varying vec2 u;
      void main() { vec4 sum = vec4(0.0); float soft = 0.0, mask = texture2D(map, u).a; vec2 spread = step * mix(0.3, 1.0, mask); // the view outside stays sharper
        for (int i = 0; i < ${taps}; i++) { float f = float(i) + 0.5, r = sqrt(f / ${taps}.0), t = f * 2.3999632 + turn; vec4 s4 = texture2D(map, u + vec2(cos(t), sin(t)) * r * spread); vec3 c = min(s4.rgb, vec3(6.0)); float w = 1.0 + dot(c, vec3(0.3)); sum += vec4(c * w, w); soft += s4.a; }
        gl_FragColor = vec4(sum.rgb / sum.a, max(last, soft / ${taps}.0)); }`,
  }));
  const wide = blurred(24), fine = blurred(12);
  return {
    texture: soft.texture,
    size(w: number, h: number) { sharp.setSize(w, h); half.setSize(Math.max(2, Math.round(w * 0.75)), Math.max(2, Math.round(h * 0.75))); soft.setSize(Math.max(2, Math.round(w * 0.75)), Math.max(2, Math.round(h * 0.75))); },
    draw(scene: T.Scene, camera: T.Camera, blur: number, aspect: number) {
      const keep = scene.background; scene.background = null;
      camera.layers.set(1); renderer.setRenderTarget(sharp); renderer.clear(); renderer.render(scene, camera);
      map.value = sharp.texture; last.value = 0; turn.value = 0; step.value.set((blur * 1.12) / aspect, blur * 1.12); renderer.setRenderTarget(half); wide.render(renderer);
      map.value = half.texture; last.value = 1; turn.value = 1.1; step.value.multiplyScalar(0.42); renderer.setRenderTarget(soft); fine.render(renderer);
      renderer.setRenderTarget(null); camera.layers.set(0); scene.background = keep;
    },
    dispose() { for (const t of [sharp, half, soft]) t.dispose(); for (const q of [wide, fine]) { (q.material as T.Material).dispose(); q.dispose(); } },
  };
}

type Setup = { small: boolean; /** Coming from another page: start inside the graphics card, or behind the glass of the monitor. */ within: Within; sky: Sky; signal: AbortSignal; /** How much has arrived, 0 to 1. */ progress: (part: number) => void; /** Too slow even after saving everywhere. */ slow: () => void; /** The graphics were lost. */ fail: () => void; /** The first picture is on screen. */ drawn: () => void; /** The desktop has finished starting, in front of the visitor. */ started: () => void };

/** The page the visitor comes from, when the computer was not there yet. */
export type Within = "" | "shop" | "about";
/** What the menu asks of the camera: nothing, the whole computer, or to wait under a panel. */
export type MenuLook = "" | "wires" | "panel";
export async function mountMachine(host: HTMLElement, { small, sky, within, signal, fail, drawn: shownFirst, started, progress, slow: tooSlow }: Setup) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor("#17246b");
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", fail);
  // The pictures are unpacked beside the page's own work, so nothing freezes while they arrive.
  const bitmaps = typeof createImageBitmap === "function", total = { got: 0, all: 0 };
  const count = (size: number) => { total.all += size; let had = 0; return (part: number) => { total.got += size * (part - had); had = part; progress(total.got / total.all); }; };
  const picture = async (url: string) => {
    const done = count(1);
    let t: T.Texture;
    if (bitmaps) {
      const loader = new T.ImageBitmapLoader(); loader.setOptions({ imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
      t = new T.Texture(await loader.loadAsync(url)); t.needsUpdate = true;
    } else t = await new T.TextureLoader().loadAsync(url);
    t.flipY = false; done(1);
    return t;
  };
  const size = small ? "-small" : "";
  const light = async (name: string) => {
    const t = await picture(`/model/${name}${size}.webp`);
    t.anisotropy = 4; t.channel = 0;
    return t;
  };
  const names = ["case", "board", "desk", "table", "set"];
  /** Room light and reflections for one time of day. The other one is fetched only when asked for. */
  const hour = async (dark: boolean) => {
    const [view, ...maps] = await Promise.all([picture(dark ? "/model/room-night.webp" : "/model/room.webp"), ...names.map((n) => light(`${n}-${dark ? "night" : "off"}`))]);
    const reflections = studio(renderer, view, dark ? 2 : 8); view.dispose();
    return { reflections, maps };
  };
  const model = async () => {
    const done = count(9), res = await fetch("/model/computer.glb", { signal });
    if (!res.ok) throw new Error(`The model answered ${res.status}`);
    // Read piece by piece, so the loading picture shows what has really arrived.
    const chunks: Uint8Array[] = [], reader = res.body?.getReader(); let size = 0;
    for (;;) { const piece = await reader?.read(); if (!piece || piece.done) break; chunks.push(piece.value); size += piece.value.length; done(Math.min(0.97, size / MODEL)); }
    const data = new Uint8Array(size); let at = 0;
    for (const c of chunks) { data.set(c, at); at += c.length; }
    const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(reader ? data.buffer : await res.arrayBuffer(), "/model/");
    done(1); return model;
  };
  const [gltf, art, wood, chalk, first] = await Promise.all([
    model(),
    picture(`/model/pcb${size}.webp`),
    picture("/model/wood.webp"), picture("/model/chalk.webp"),
    hour(sky.night > 0.5),
  ]).then((all) => { signal.throwIfAborted(); return all; }).catch((e) => { renderer.dispose(); renderer.forceContextLoss(); throw e; });
  // The computer's own light is dark until Power on, so its pictures come after the first view.
  const dark = () => { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
  const maps: T.Texture[] = names.map(dark); let lightsIn = 0, litUp = false;
  art.colorSpace = T.SRGBColorSpace; art.anisotropy = 8;

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.05, 120);
  const hours: Partial<Record<"day" | "night", typeof first>> = { [sky.night > 0.5 ? "night" : "day"]: first };
  scene.environment = first.reflections;
  const behind = backdrop(renderer); scene.background = behind.texture;
  scene.add(gltf.scene);
  const room = { value: 1 }, power = { value: 0 }, night = { value: sky.night > 0.5 ? 1 : 0 };
  const aim = { night: night.value }, outdoors = atmosphere(), { cloud, sun, shade } = outdoors.u;
  let flash = 0, strike = 14;
  const blank = dark();
  const dayMaps = names.map((_, i) => ({ value: hours.day?.maps[i] ?? blank })), nightMaps = names.map((_, i) => ({ value: hours.night?.maps[i] ?? blank }));
  const air = ambience(scene, small, wood, chalk, outdoors.u.wet), lamps = lights(scene, power, night);

  /** Standard material lit by the baked maps, with reflections held back where no light reaches. */
  const lit = (finish: string, group: string) => {
    const [color, metalness, roughness] = (FINISH[finish] ?? FINISH.white);
    const i = names.indexOf(group), indoors = group === "table" || group === "set", within = group === "case" || group === "board";
    const m = new T.MeshStandardMaterial({ color, metalness, roughness, lightMap: maps[i], map: finish === "board" ? art : null }); m.userData.group = i;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { dayMap: dayMaps[i], nightMap: nightMaps[i], room, power, night, cloud, sun, shade });
      shader.fragmentShader = `uniform sampler2D dayMap, nightMap; uniform float room, power, night, cloud; uniform vec3 sun, shade;\n${shader.fragmentShader}`.replace("#include <lights_fragment_maps>", `
        // Only the lights that are on are looked up.
        vec3 day = vec3(0.0), dark = vec3(0.0), own = vec3(0.0);
        if (night < 1.0) day = texture2D(dayMap, vLightMapUv).rgb;
        if (night > 0.0) dark = texture2D(nightMap, vLightMapUv).rgb;
        if (power > 0.0) own = texture2D(lightMap, vLightMapUv).rgb;
        // Clouds spread the sunlight: bright patches flatten into even light.
        day *= day * 1.6; day = day / (1.0 + 0.8 * cloud * dot(day, vec3(0.333)));
        day *= mix(shade, sun, smoothstep(0.35, 1.1, dot(day, vec3(0.333)))) * (1.0 - night);
        vec3 baked = (day + (dark * dark * 2.0${indoors ? "" : " + vec3(0.012, 0.02, 0.05)"}) * night) * room + own * own * 3.0 * power;
        irradiance += baked * PI;
        float reach = clamp(dot(baked, vec3(0.45, 0.45, 0.3)) * 1.7, 0.03, 1.0);
        radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * mix(vec3(1.0), sun, 0.75 * (1.0 - night)) * reach + baked * 0.4 * metalnessFactor;`);
      if (indoors) air.surface(shader, finish);
      if (within) lamps.onto(shader);
    };
    m.customProgramCacheKey = () => (indoors ? `room-${finish}` : within ? "within" : "baked");
    return m;
  };
  const cache = new Map<string, T.Material>();
  const once = (key: string, make: () => T.Material) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key)!; };
  /** The lampshade, and paper lanterns: painted in daylight; at night warm light through it, hottest near the bulb. */
  const lampshade = (m: T.MeshBasicMaterial) => {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { night, sun, shade });
      shader.vertexShader = `varying vec3 way;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nway = mat3(modelMatrix) * normal;");
      shader.fragmentShader = `uniform float night; uniform vec3 sun, shade; varying vec3 way;\n${shader.fragmentShader}`.replace("#include <color_fragment>", `
        vec3 w = normalize(way);
        vec3 paint = vec3(0.62, 0.7, 0.92) * (0.42 + 0.7 * max(0.0, dot(w, normalize(vec3(0.7, 0.75, 0.1)))) + 0.12 * max(0.0, -w.x)) * min(vec3(1.25), mix(shade, sun, 0.5));
        vec3 warm = mix(vec3(1.5, 0.66, 0.17), vec3(0.72, 0.24, 0.045), smoothstep(-0.1, 0.95, w.y)) * (0.72 + 0.28 * abs(w.z));
        diffuseColor.rgb = mix(paint, warm, night);`);
    };
    return m;
  };
  /** Parts that are not baked take the colour of the daylight here. */
  const free = (finish: string) => once(`free:${finish}`, () => { const [color, metalness, roughness] = (FINISH[finish] ?? FINISH.white); const m = new T.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.75 });
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, { night, sun, shade });
        shader.vertexShader = `varying vec3 blade;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nblade = position * length(modelMatrix[0].xyz);");
        shader.fragmentShader = `uniform float night; uniform vec3 sun, shade; varying vec3 blade;\n${shader.fragmentShader}`
          .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nvec3 light = mix(vec3(1.0), min(vec3(1.25), mix(shade, sun, 0.5)), 1.0 - night); reflectedLight.indirectDiffuse *= light; reflectedLight.indirectSpecular *= light;")
          // Fan blades: each one falls into the shadow of the next toward its back edge and near the hub.
          .replace("#include <color_fragment>", finish === "smoke" ? "#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.3, 0.36, 0.55), vec3(1.0), smoothstep(-0.085, 0.06, blade.z)) * mix(0.7, 1.0, smoothstep(0.15, 0.32, length(blade.xy)));" : "#include <color_fragment>");
        if (finish === "smoke") lamps.blades(shader);
      };
      m.customProgramCacheKey = () => `free-${finish === "smoke"}`;
      return m; });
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
      const m = new T.MeshBasicMaterial(); glows.push({ name: finish === "glow_lamp" ? "lamp" : group, m, color: new T.Color(/^glow_(fan|pump)/.test(group) ? "#8fb0ff" : GLOW[finish][0]).multiplyScalar(GLOW[finish][1]) }); o.material = m;
      if (finish === "glow_lamp") lampshade(m);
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
      o.material = free(finish);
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
  const big = display(1280, 720, "screen_monitor"), dial = display(256, 256, "screen_pump");
  const font = (px: number, weight = 650) => `${weight} ${px}px "Sofia Sans Semi Condensed Variable", sans-serif`;
  let facts: Facts = { officers: 17, net: "ask" }, drawn = "", dialState = "";
  // Starting up: black screen, the logo with a ring of turning dots, ones and zeros, then the desktop.
  const BOOT = 3, CLOSE = 2.8, HANDOVER = 2.6, logo = new Image();
  const page = document.querySelector(".about"); // while it shows its own desktop, the monitor only needs the wallpaper
  let counted = 0, boot = 0, painted = 0, closing = 0, closed: (() => void) | undefined; // closing counts down while it shuts down
  // `switched`: the power is on, because it was pressed or because the visitor travelled past the button. It stays on until it is turned off.
  // `pressed`: it was, so it starts at once and nothing waits for the camera. `ran`: its desktop has started. `glow`: how far its lights have come on.
  // `fresh`: it came on without its startup, because the visitor flew past it: then the picture fades in.
  // `stay`: it is being turned off where the visitor is, without going to the monitor.
  // `direct`: it is on, so the way between the first screen and the monitor no longer stops at the button.
  let direct = false, ran = false, switched = false, pressed = false, stay = false, fresh = 1, glow = 0, top = 0, arrived = 0;
  function ring(since: number, y: number) { // the dots chase each other: quick over the top, slow at the bottom
    const { c } = big; c.fillStyle = "#eff3ff";
    for (let i = 0; i < 6; i++) {
      const t = since - i * 0.11, turn = (t / 1.9) % 1, angle = (turn * 2 - Math.sin(turn * 4 * Math.PI) / (4 * Math.PI) * 1.6) * 2 * Math.PI + Math.PI / 2;
      if (t > 0) { c.beginPath(); c.arc(960 + Math.cos(angle) * 48, y + Math.sin(angle) * 48, 7.5, 0, 7); c.fill(); }
    }
  }
  /** The same desktop as src/components/Desktop.tsx and its styles, for when the monitor is seen from another part. Sizes in hundredths of its width. */
  function paintDesktop(c: CanvasRenderingContext2D) {
    const face = (px: number, weight: number, family = "Sofia Sans Variable") => { c.font = `${weight} ${px}px "${family}", sans-serif`; }, wide = (t: string) => c.measureText(t).width;
    const block = (x: number, y: number, w: number, h: number, colour: string, r: number | number[]) => { c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
    const icon = (path: string, x: number, y: number, size: number, colour: string) => { c.save(); c.translate(x, y); c.scale(size / 20, size / 20); c.strokeStyle = colour; c.lineWidth = 1.5; c.lineCap = c.lineJoin = "round"; c.stroke(new Path2D(path)); c.restore(); };
    const word = (t: string, x: number, y: number, px: number, colour = "#eff3ff", align: CanvasTextAlign = "left", weight = 550) => { face(px, weight); c.fillStyle = colour; c.textAlign = align; c.fillText(t, x, y); };
    const has = (id: string) => page?.querySelector(`.window.${id}`), path = (id: string) => page?.querySelector(`[data-task="${id}"] path`)?.getAttribute("d") ?? "", all = (q: string) => [...(page?.querySelectorAll<HTMLElement>(q) ?? [])];
    const disc = (x: number, y: number, r: number, fill: string, line = "") => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = 0.16; c.stroke(); } };
    const frame = (id: string, title: string, x: number, y: number, w: number, h: number) => {
      c.shadowColor = "rgba(4,8,30,0.45)"; c.shadowBlur = 55; c.shadowOffsetY = 22; block(x, y, w, h, "#161c33", 0.9); c.shadowColor = "transparent"; block(x, y, w, 4.4, "#232b49", [0.9, 0.9, 0, 0]);
      icon(path(id), x + 1.4, y + 0.9, 2.6, "#eff3ff"); word(title, x + 4.9, y + 2.3, 2, "#eff3ff", "left", 600); icon("M5 5l10 10M15 5L5 15", x + w - 3.8, y + 0.9, 2.6, "#eff3ff"); if (id === "calendar") icon("M5 5h10v10H5z", x + w - 8.8, y + 0.9, 2.6, "#eff3ff");
    };
    c.save(); c.scale(19.2, 19.2); c.textBaseline = "middle";
    const large = !has("logic"), step = large ? 46 / 3 : 20.5 / 3, box = large ? 6 : 5.4, letters = large ? 2.9 : 1.42, tall = box + (large ? 0.4 : 0.6) + letters * 1.35;
    sections.filter((x) => "icon" in x).forEach((x, i) => {
      const mid = 3.5 + step * ((i % 3) + 0.5), top = 26 + Math.floor(i / 3) * 10.25 + (10.25 - tall) / 2; block(mid - box / 2, top, box, box, "#161c33", 1.2); icon(x.icon, mid - box * 0.3, top + box * 0.2, box * 0.6, "#eff3ff"); word(x.name, mid, top + tall - letters * 0.65, letters, "#eff3ff", "center");
    });
    const windows: Record<string, () => void> = {
      info: () => {
        frame("info", "About ACEL", 3.5, 3.5, 46, 20.5); face(2.95, 700, "Sofia Sans Semi Condensed Variable"); c.letterSpacing = "-0.03px"; c.textAlign = "left";
        const lines = [""]; for (const part of [...about.split(" "), "More"]) { const line = `${lines.at(-1)} ${part}`.trim(); if (wide(line) > 41.2) lines.push(part); else lines[lines.length - 1] = line; }
        lines.forEach((line, i) => {
          const y = 11.27 + i * 3.304, rest = i === lines.length - 1 ? line.slice(0, -4) : line; c.fillStyle = "#eff3ff"; c.fillText(rest, 5.9, y);
          if (rest !== line) { const x = 5.9 + wide(rest); c.fillStyle = "#8fb0ff"; c.fillText("More", x, y); c.fillRect(x, y + 1.4, wide("More"), 0.22); }
        }); c.letterSpacing = "0px";
      },
      calendar: () => {
        frame("calendar", "Calendar", 51.5, 3.5, 45, 43); face(2.7, 700, "Sofia Sans Semi Condensed Variable"); c.fillStyle = "#eff3ff"; c.textAlign = "left"; c.fillText(page?.querySelector("[data-month]")?.textContent ?? "", 56.7, 11.2); const title = wide(page?.querySelector("[data-month]")?.textContent ?? ""); icon("M12 5l-5 5 5 5", 53.3, 9.9, 2.6, "#c9d3fb"); icon("M8 5l5 5-5 5", 57.3 + title, 9.9, 2.6, "#c9d3fb");
        { // the next event, cut off where the month begins, as in the window itself
        let coming = all(".calendar .coming")[0]?.textContent ?? ""; const room = 94.5 - (56.7 + title + 5.4); face(1.9, 550);
        if (wide(coming) > room) { while (coming && wide(`${coming}…`) > room) coming = coming.slice(0, -1); coming = coming ? `${coming.trimEnd()}…` : ""; }
        word(coming, 94.5, 11.3, 1.9, "#c9d3fb", "right");
      }
        const days = all(".calendar li button"), first = parseInt((days[0]?.parentElement as HTMLElement | undefined)?.style.gridColumnStart || "1") - 1, across = (i: number) => 53.5 + (41 / 7) * ((i % 7) + 0.5), high = 30.6 / (Math.ceil((first + days.length) / 7) + 1), down = (row: number) => 14.1 + high * (row + 0.5);
        ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => word(d, across(i), down(0), 2.1, "#c9d3fb", "center", 650));
        days.forEach((d, i) => {
          const n = first + i, x = across(n), y = down(1 + Math.floor(n / 7)), now = d.hasAttribute("aria-current"), mark = d.classList;
          if (now) disc(x, y, 2.1, "#2746b8"); else if (mark.contains("feast")) disc(x, y, 2.02, "", "#8e9be0");
          word(`${i + 1}`, x, y, 2.1, "#eff3ff", "center", now ? 700 : 550); if (mark.contains("event")) { c.fillStyle = "#8fb0ff"; c.fillRect(x - 0.4, y + 0.95, 0.8, 0.8); }
        });
      },
      logic: () => {
        frame("logic", "Logic gate", 25.5, 26, 24, 20.5); const on = (e?: HTMLElement) => e?.getAttribute("aria-pressed") === "true";
        all(".gates button").forEach((b, i) => { const x = 27.5 + i * 5.15; block(x, 32.2, 4.55, 3, on(b) ? "#2746b8" : "#232b49", 0.4); word(b.textContent ?? "", x + 2.275, 33.75, 1.7, "#eff3ff", "center", 600); });
        all(".circuit button").forEach((b, i) => { const y = 36.7 + i * 4.9; block(27.5, y, 5.6, 3.4, on(b) ? "#2746b8" : "#161c33", 0.4); c.strokeStyle = "#8e9be0"; c.lineWidth = 0.14; c.beginPath(); c.roundRect(27.57, y + 0.07, 5.46, 3.26, 0.4); if (!on(b)) c.stroke(); word(b.textContent ?? "", 30.3, y + 1.75, 1.9, "#eff3ff", "center", 600); });
        c.save(); const k = Math.min(10.8 / 120, 8.3 / 60); c.translate(33.1 + (10.8 - 120 * k) / 2, 36.7 + (8.3 - 60 * k) / 2); c.scale(k, k);
        for (const p of all(".circuit svg path") as unknown as SVGPathElement[]) { const body = p.classList.contains("body"), d = new Path2D(p.getAttribute("d") ?? ""); c.strokeStyle = body ? "#c9d3fb" : p.classList.contains("hot") ? "#8fb0ff" : "#8e9be0"; c.lineWidth = 2.4; if (body && !p.classList.contains("arc")) { c.fillStyle = "#c9d3fb"; c.fill(d); } c.stroke(d); }
        c.restore(); const out = all(".circuit output")[0]; disc(45.7, 40.85, 1.75, out?.classList.contains("hot") ? "#2746b8" : "", "#8e9be0"); word(out?.textContent ?? "", 45.7, 40.9, 1.9, "#eff3ff", "center", 650);
      },
    };
    // Where the visitor has moved them, and the one used last on top.
    all(".window").sort((a, b) => +a.style.zIndex - +b.style.zIndex).forEach((el) => {
      const id = Object.keys(windows).find((w) => el.classList.contains(w)), [x = 0, y = 0] = el.style.translate.split(" ").map((v) => parseFloat(v) || 0);
      if (id) { c.save(); c.translate(x, y); windows[id](); c.restore(); }
    });
    block(0, 50.05, 100, 6.2, "rgba(13,22,64,0.84)", 0); icon("M10 2.5v7M6 5.2a6.2 6.2 0 1 0 8 0", 2.7, 51.75, 2.8, "#eff3ff");
    if (logo.complete && logo.naturalWidth) { c.imageSmoothingQuality = "high"; c.drawImage(logo, 38.8, 50.95, 4.4, 4.4); }
    ["info", "calendar", "logic"].forEach((id, i) => { const x = 47 + i * 6; icon(path(id), x - 1.4, 51.75, 2.8, "#eff3ff"); if (has(id)) block(x - 0.97, 55.05, 1.94, 0.3, "#c9d3fb", 0.15); });
    let end = 97.8; for (const t of [clockText(sky), dayText(), sky.known ? weatherText(sky) : ""]) { word(t, end, 53.15, 2, "#eff3ff", "right"); end -= wide(t) + 1.5; }
    c.restore();
  }
  function wallpaper(c: CanvasRenderingContext2D) {
    const g = c.createRadialGradient(700, 300, 0, 700, 300, 1700); g.addColorStop(0, "#2340a4"); g.addColorStop(1, "#111b52");
    c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 9; i++) { // folded ribbons of light
      const x = 900 + i * 105, b = c.createLinearGradient(x - 300, 0, x + 420, 900);
      b.addColorStop(0, "rgba(201,211,251,0.16)"); b.addColorStop(0.55, "rgba(70,104,220,0.14)"); b.addColorStop(1, "rgba(13,22,64,0.25)");
      c.fillStyle = b; c.beginPath(); c.moveTo(x - 420, 1080); c.bezierCurveTo(x - 330, 640 - i * 26, x + 60 - i * 14, 420, x + 250, -20); c.lineTo(x + 420, -20); c.bezierCurveTo(x + 260, 480, x - 40, 760 - i * 22, x - 60, 1080); c.fill();
    }
  }
  /** Ones and zeros pop up from the top of the monitor to the bottom, and leave the wallpaper behind them, or on the way out the dark. */
  const SWEEP = 0.8;
  function binary(c: CanvasRenderingContext2D, t: number, leaves: boolean) {
    const size = 80, line = clamp(t / SWEEP, 0, 1) * 1080, chance = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    c.save(); c.globalAlpha = 1; c.beginPath(); if (leaves) c.rect(0, 0, 1920, line); else c.rect(0, line, 1920, 1080 - line); c.clip(); wallpaper(c); c.restore();
    c.save(); c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < 24 * 14; i++) {
      const row = Math.floor(i / 24), x = (i % 24) * size, y = row * size, f = (t - (row / 13.5) * SWEEP + 0.12 - chance(i) * 0.14) / 0.42;
      if (f <= 0 || f >= 1) continue;
      const pop = f < 0.3 ? 1.3 * Math.sin((f / 0.3) * (Math.PI / 2)) : 1 + 0.3 * Math.max(0, 1 - (f - 0.3) / 0.15), seen = f < 0.55 ? 1 : 1 - (f - 0.55) / 0.45;
      c.globalAlpha = seen * Math.min(1, f / 0.12); c.fillStyle = "#0d1640"; c.fillRect(x, y, size, size);
      c.globalAlpha = seen * (0.4 + 0.6 * chance(i + 500)); c.fillStyle = "#c9d3fb"; c.font = font(62 * pop, 700); c.fillText(chance(i + 900) < 0.5 ? "0" : "1", x + size / 2, y + size * 0.54);
    }
    c.restore();
  }
  function paintScreens() {
    const state = closing ? "closing" : boot <= 0 ? "off" : boot < BOOT ? "boot" : "on", away = state === "on" && document.documentElement.dataset.here !== "connect" && !page?.classList.contains("live") ? Math.round((1 - far) * 8) / 8 : 0, key = `${state}${facts.officers}${away ? `${sky.minute} ${away}` : ""}${fresh < 1 ? Math.round(fresh * 10) : ""}`; // the desktop makes way for the label of the menu
    if (state === "boot" || state === "closing" ? clock - painted < 1 / 30 : key === drawn) return paintDial(state, key);
    painted = clock; drawn = key;
    const { c } = big, W = c.canvas.width, u = W / 1920;
    c.setTransform(u, 0, 0, u, 0, 0); c.globalAlpha = 1;
    c.fillStyle = "#04060f"; c.fillRect(0, 0, 1920, 1080);
    const shown = clamp((boot - 0.5) / 0.4, 0, 1) * clamp((1.7 - boot) / 0.3, 0, 1);
    if (state === "on") wallpaper(c);
    if (state === "boot" && boot > 1.6) binary(c, boot - 1.6, true);
    if (state === "closing" && CLOSE - closing < 1.3) binary(c, CLOSE - closing, false);
    // The logo stays until the page's own logo takes over and flies to the corner.
    if (state === "boot" && boot < HANDOVER && logo.complete && logo.naturalWidth) { c.globalAlpha = clamp((boot - 0.5) / 0.6, 0, 1) * (arrived > -0.3 ? 1 : clamp((HANDOVER - boot) / 0.3, 0, 1)); c.imageSmoothingQuality = "high"; c.drawImage(logo, 720, 200, 480, 480); }
    if (state === "boot" && shown) {
      c.globalAlpha = shown;
      ring(boot - 0.6, 840);
    }
    if (state === "closing") {
      const t = CLOSE - closing; c.globalAlpha = clamp((t - 0.7) / 0.3, 0, 1) * clamp((closing - 0.35) / 0.3, 0, 1);
      ring(t + 1, 470); c.font = font(74); c.textAlign = "center"; c.fillText("Shutting down", 960, 645); c.textAlign = "left"; c.globalAlpha = 1;
    }
    if (away) { c.globalAlpha = away; paintDesktop(c); c.globalAlpha = 1; }
    if (state === "on" && fresh < 1) { c.globalAlpha = 1 - fresh; c.fillStyle = "#000"; c.fillRect(0, 0, 1920, 1080); c.globalAlpha = 1; }
    if (state === "boot" && boot > 2.5 && !page?.classList.contains("live")) { c.globalAlpha = (boot - 2.5) / (BOOT - 2.5) * (1 - far); paintDesktop(c); c.globalAlpha = 1; } // seen from afar
    big.map.needsUpdate = true;
    paintDial(state, key);
  }
  function paintDial(state: string, key: string) {
    const face = `${key}${Math.round(facts.officers * counted)}`;
    if (dialState === face) return;
    dialState = face;
    const d = dial.c; d.fillStyle = state === "off" ? "#050607" : "#17246b"; d.fillRect(0, 0, 256, 256);
    if (state !== "off") { d.textAlign = "center"; d.fillStyle = "#eff3ff"; d.font = font(104, 700); d.fillText(`${Math.round(facts.officers * counted)}`, 128, 146); d.fillStyle = "#c9d3fb"; d.font = font(25); d.fillText(facts.officers === 1 ? "officer" : "officers", 128, 184); }
    dial.map.needsUpdate = true;
  }

  // ----- journey -----
  const still = matchMedia("(prefers-reduced-motion: reduce)"), pointed = matchMedia("(pointer: fine)").matches;
  type Key = { y: number; shot: Shot; rest: boolean; stop: Stop };
  let keys: Key[] = [], marks: Record<string, [number, number]> = {}, W = 1, H = 1, tall = false, end = 1;
  const pose = (s: Shot) => {
    const [x, y, w, h] = tall ? s.tall : s.wide, a = W / H;
    const d = Math.max(s.size[0] / (2 * V * a * w), s.size[1] / (2 * V * h));
    return [...s.at.toArray(), ...s.from.clone().multiplyScalar(d).toArray(), x + w / 2 - 0.5, y + h / 2 - 0.5, s.dim, s.light];
  };
  let poses: number[][] = [], slopes: number[][] = [];
  let halt: { stop: Stop; part: number } | undefined; // where on the journey the camera was when the window began to change
  let u = 1; // the unit of every size and distance given in code (src/lib/opening.ts)
  let deskWidth = 1000, menu = false, covered = false, resting = false, far = 0, whole: number[] = [], spots: ((s: Record<string, [number, number]>) => void) | undefined;
  function measure() {
    marks = {};
    for (const el of document.querySelectorAll<HTMLElement>("[data-part]")) {
      if (!el.offsetHeight) continue; // the travel gap is hidden with reduced motion
      const box = (el.closest(".pin-spacer") ?? el).getBoundingClientRect(), top = box.top + scrollY;
      marks[el.dataset.part!] = [top, Math.max(top + 1, top + box.height - innerHeight)];
    }
    end = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    keys = stops.filter((s) => !(direct && s.shot === "power")).map((s) => { const [a, b] = marks[s.part] ?? [0, 1]; return { y: Math.min(end, a + (b - a) * s.at + (s.onward ? innerHeight * 0.5 : 0)), shot: shots[(tall && s.tall) || s.shot], rest: !!s.rest, stop: s }; });
    for (let i = 1; i < keys.length; i++) keys[i].y = Math.max(keys[i].y, keys[i - 1].y + 1);
    // Zoomed or turned: some sections find their new length only a little later, so the camera is put back at its stop each time.
    const i = halt && performance.now() < turning ? keys.findIndex((k) => k.stop === halt!.stop) : -1;
    if (i >= 0 && i < keys.length - 1) at = keys[i].y + halt!.part * (keys[i + 1].y - keys[i].y);
    const [, , rw, rh] = tall ? shots.monitor.tall : shots.monitor.wide;
    deskWidth = Math.round(Math.min(W * rw, H * rh * 1.775)); document.documentElement.style.setProperty("--dw", `${deskWidth}px`);
    poses = keys.map((k) => pose(k.shot));
    // The first screen has its own rule, shared with the loading outline, so the computer appears exactly on its lines.
    const space = readRoom(), view = space && firstView(space);
    if (view) poses[0] = [...view.at, ...view.from.map((v) => v * view.distance), view.x / W, view.y / H, 0, 1];
    whole = pose(tall ? shots.overviewTall : shots.overview);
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

  let at = scrollY, width = innerWidth, turning = 0, frame = 0, last = 0, clock = 0, dead = false, ratio = 1, saving = 0, slow = 0, seen = 0;
  const look = new T.Vector3(), rest = drive?.position.clone(), way = new T.Vector3(0, 1, 0);
  const find = finder(camera), flow = dataFlow(scene, small), thought = traveller(scene);
  // A soft lamp that lights the part under the pointer and flashes when it is pressed.
  const lamp = new T.PointLight("#c4d3ff", 0, 3.2, 1.6), hint = Object.assign(document.createElement("p"), { className: "hint" });
  hint.setAttribute("aria-hidden", "true"); document.body.append(hint); scene.add(lamp);
  // Each memory stick carries the name of what it holds, printed into its own front face.
  const sticks = [0, 1, 2].map((n) => {
    const glow = glows.find((g) => g.name === `glow_ram${n}`), at = inTower(0.08, -0.1, 3.6);
    gltf.scene.getObjectByName(`glow_ram${n}`)?.traverse((o) => {
      if (!glow || !(o instanceof T.Mesh)) return;
      new T.Box3().setFromObject(o).getCenter(at);
      const g = (o.geometry as T.BufferGeometry).clone(), from = g.attributes.position, uv = new Float32Array(from.count * 2), v = new T.Vector3(), across = inTower(1, 0, 0).sub(inTower(0, 0, 0));
      const spots = Array.from({ length: from.count }, (_, i) => { v.fromBufferAttribute(from, i).applyMatrix4(o.matrixWorld); return [v.dot(across), v.y]; });
      const [xs, zs] = [0, 1].map((k) => spots.map((q) => q[k])), left = Math.min(...xs), low = Math.min(...zs), wide = Math.max(...xs) - left, high = Math.max(...zs) - low;
      spots.forEach(([x, z], i) => uv.set([(x - left) / wide, (z - low) / high], i * 2));
      g.setAttribute("uv", new T.BufferAttribute(uv, 2)); o.geometry = g;
      const c = document.createElement("canvas"); c.width = 128; c.height = Math.min(2048, Math.round(128 * high / wide)); const d = c.getContext("2d")!, map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      const print = () => { d.resetTransform(); d.fillStyle = "#fff"; d.fillRect(0, 0, c.width, c.height); d.translate(64, c.height / 2); d.rotate(-Math.PI / 2); d.fillStyle = "#17246b"; d.font = font(122, 750); d.textAlign = "center"; d.textBaseline = "middle"; d.fillText(work[n].title, 0, 6); map.needsUpdate = true; };
      print(); document.fonts.load(font(122, 750)).then(() => { print(); wake(); });
      glow.m.map = map; glow.m.needsUpdate = true;
    });
    at.y -= 0.55; // the wire is plugged in below the name
    return at;
  });
  // A live wire from the part to its words on the page.
  const line = document.createElement("div"); line.className = "wire"; line.setAttribute("aria-hidden", "true"); line.innerHTML = `<svg><path pathLength="1" /><path pathLength="1" /><circle r="5" /><g class="signals">${'<path pathLength="1" /><path pathLength="1" />'.repeat(3)}</g></svg>`; document.body.append(line);
  const wires = line.querySelectorAll("svg > path"), signals = [0, 1, 2].map((i) => [...line.querySelectorAll(".signals path")].slice(i * 2, i * 2 + 2)), dot = line.querySelector("circle")!, range = document.createRange();
  const stick = drive && new T.Box3().setFromObject(drive).getCenter(new T.Vector3()); // the USB stick, before it is plugged in
  let idx = 0, wired = "", before = 0;
  // Parts idle until the visitor reaches them, then keep running. `filled` is the last memory stick written, `seated` the stick in the port.
  const awake = new Set<SectionId>(), level = new Map<string, number>();
  let filled = -1, seated = false, ask = 0, read = 0, picked = 0, sent = 0, row: HTMLElement | undefined;
  function point(y: number, dt: number) {
    let target = 0, strength = 0, on: (typeof route)[number] | undefined;
    route.forEach((id, i) => {
      const [a, b] = marks[id] ?? [0, 1];
      if (y < a - 2) return;
      target = i; on = y <= b + 2 ? id : undefined;
      if (!on && i < route.length - 1) { const f = clamp((y - b) / (marks[route[i + 1]][0] - b) / (id === "about" ? 0.5 : 1), 0, 1); if (id === "about" && f === 1 && !hop && !far) awake.add("officers"); target = i + ease(clamp(f * 1.2, 0, 1)); strength = Math.min(1, Math.sin(f * Math.PI) * 2); }
    });
    const step = clamp(Math.floor(through("work", y) * 3), 0, 2);
    if (!hop && !far && !still.matches) route.forEach((id) => { // everything passed since the last frame counts
      const [a, b] = marks[id] ?? [0, 1];
      if (Math.max(before, y) < a - 2 || Math.min(before, y) > b + 2) return;
      if (!awake.has(id)) { awake.add(id); if (id === "files") read = 1; if (id === "shop") picked = 1; if (id === "connect") sent = 1; }
      if (id === "work") filled = Math.max(filled, step);
    });
    before = y;
    idx = still.matches || !strength ? target : idx + (target - idx) * (1 - Math.exp(-dt * 14));
    thought.update(idx, still.matches || hop || far ? 0 : strength, camera.position.distanceTo(look));
    const show = !!on && !dive && on !== "about" && on !== "officers" && !hop && !far && (!still.matches || on === "connect") && !(on === "join" && through("join", y) > 0.52), id = show ? `${on}${on === "work" ? step : ""}` : "";
    if (id !== wired) { wired = id; line.classList.toggle("show", show); line.classList.toggle("in", on === "join"); line.classList.toggle("three", on === "connect"); for (const w of line.querySelectorAll("path")) { w.style.animation = "none"; void w.getBoundingClientRect(); w.style.animation = ""; } }
    if (!show || !on) return;
    const from = on === "work" ? sticks[step] : spot[on];
    if (!held) lamp.position.copy(from).addScaledVector(front, 0.9);
    corner.copy(from); if (on === "join" && stick && drive && rest) corner.copy(stick).add(drive.position).sub(rest);
    camera.updateMatrixWorld(); corner.project(camera);
    const px = Math.round((corner.x + 1) * W) / 2, py = Math.round((1 - corner.y) * H) / 2, own = on === "files" && !tall && row?.isConnected && row.closest("#files") ? row.querySelector("h3") : null, view = own?.closest(".reel")?.getBoundingClientRect(), place = own?.getBoundingClientRect();
    dot.setAttribute("cx", px.toFixed(1)); dot.setAttribute("cy", py.toFixed(1));
    if (on === "connect") { send(px, py); return; }
    const words = own && view && place && place.top >= view.top && place.bottom <= view.bottom ? own : document.getElementById(on)?.querySelectorAll(on === "work" ? "h3" : "h2")[on === "work" ? step : 0];
    if (!words) return;
    range.selectNodeContents(words); const r = range.getBoundingClientRect(), ly = r.top + r.height * 0.55, side = r.left > px ? r.left - 16 * u : r.right + 16 * u, way = Math.sign(side - px), dx = Math.abs(side - px), dy = Math.abs(ly - py), k = Math.min(dy, Math.max(0, dx - 24 * u));
    // Straight, then a 45 degree bend like a track on a board, then straight into the words.
    let under = 0; // memory's wire runs below the processor's display
    if (on === "work" && !tall) { corner.copy(beside).project(camera); under = Math.max((words.parentElement?.querySelector("p")?.getBoundingClientRect().right ?? side) + 20 * u, (corner.x + 1) / 2 * W - 24 * u); }
    const turn = Math.min(dy, 22 * u), above = (words.closest("ul")?.getBoundingClientRect().top ?? 0) - 26 * u; // on a phone it ends above the list, and the lit word shows which one
    const d = under ? `M${px} ${py}H${under}V${ly - Math.sign(ly - py) * turn}L${under - turn} ${ly}H${side}` : tall && on === "work" ? `M${px} ${py}V${above}` : tall && px < r.right + 40 * u ? `M${px} ${py}V${r.top - 6 * u}` : tall ? `M${px} ${py}V${ly - Math.min(dy, dx, 60 * u)}L${px + way * Math.min(dy, dx, 60 * u)} ${ly}H${side}` : `M${px} ${py}${dy > k ? `V${ly - Math.sign(ly - py) * k}` : ""}L${px + way * k} ${ly}H${side}`;
    if (told.get("wire") !== d) { told.set("wire", d); for (const w of wires) w.setAttribute("d", d); }
  }
  /** Three thin lines from the antenna, one to each way to reach us, side by side like tracks on a board. */
  function send(px: number, py: number) {
    const links = [...document.querySelectorAll<HTMLElement>("#connect li a")].map((a) => ({ a, box: a.getBoundingClientRect() })), edge = Math.max(...links.map((l) => l.box.right));
    const seen = links.every((l) => l.box.top > 0 && l.box.bottom < H);
    signals.forEach((pair, i) => {
      const link = links[i], y = link ? link.box.top + link.box.height / 2 : 0, gap = (tall ? 11 : 16) * u, c = 10 * u;
      // The nearest link takes the innermost track, so the lines never cross.
      const x = tall ? Math.min(W - 80 * u, Math.max(edge + 22 * u, W - 84 * u)) + i * gap : Math.max(edge + 48 * u, Math.min(px - 40 * u, edge + (px - edge) * 0.45)) + i * gap;
      const top = tall ? (links[0]?.box.top ?? 0) - 64 * u : 0, side = link ? link.box.right + 12 * u : 0, sx = tall ? px + (i - 1) * 6 * u : px, sy = tall ? py : py + (i - 1) * 6 * u, way = Math.sign(y - sy) || 1;
      const d = !link || !seen ? "" : tall ? `M${sx} ${sy}V${top - Math.abs(x - sx)}L${x} ${top}V${y - c}L${x - c} ${y}H${side}` : Math.abs(y - sy) < 2 * c ? `M${sx} ${sy}H${x + (y - sy) * way}L${x} ${y}H${side}` : `M${sx} ${sy}H${x + c}L${x} ${sy + c * way}V${y - c * way}L${x - c} ${y}H${side}`;
      for (const p of pair) { p.setAttribute("d", d); p.classList.toggle("lit", !!link && row === link.a.parentElement); }
    });
  }
  // `chosen` is the part a finger selected, `since` when the label came up, `moved` when the page last scrolled.
  let chosen: ReturnType<typeof find>, tapped: [number, number] = [0, 0], since = 0, shownState: string | undefined, moved = 0, finger = false;
  const calm = () => performance.now() - moved;
  /** Starting, shutting down or flying: nothing on the computer can be pressed. */
  const busy = () => closing > 0 || hop > 0 || dive > 0 || pass > 0 || (boot > 0 && boot < BOOT);
  const knobRing = gltf.scene.getObjectByName("glow_power"), button = knobRing ? new T.Box3().setFromObject(knobRing).getCenter(new T.Vector3()) : inTower(1.9, -0.55, 5.2), knob = [0, 0];
  /** The camera rests at the power button. */
  const atButton = () => !still.matches && !menu && Math.abs(top - 0.64) < 0.12;
  let hintWidth = 0, mouse: [number, number] | undefined, held: ReturnType<typeof find>, beat = 0, rush = 0, hop = 0, origin: number[] = [], span = 1.5, bow = 1.6, settle: (() => void) | undefined;
  /** Flies straight from what is on screen to where the page is, whatever lies between. */
  const leap = (seconds = 1.5, arc = 1.6) => { origin = [...now]; hop = 1; span = seconds; bow = arc; at = scrollY; };
  /** Whoever opened or closed the menu waits for the camera. */
  const arrive = () => { const f = settle; settle = undefined; f?.(); }
  const beside = inTower(-1.31, -0.27, 3.58), front = inTower(0, -1, 0).sub(inTower(0, 0, 0));
  const way3 = new T.Vector3();
  const nudge = { x: 0, y: 0, tx: 0, ty: 0 }, sway = { x: 0, y: 0 }; let loose = 0;
  const desktop = document.querySelector<HTMLElement>(".desktop"); let locked = "", kept: HTMLElement | undefined, landing = 0;
  /** What is not showing on the monitor cannot be pressed or reached with Tab, and nothing else opens while it shuts down. */
  function lock(dark: boolean, all: boolean) {
    if (locked === `${dark}${all}`) return;
    locked = `${dark}${all}`;
    if (dark && desktop?.contains(document.activeElement)) kept = document.activeElement as HTMLElement;
    if (desktop) desktop.inert = dark;
    // The logo flies from the monitor back to its corner: until it is there, a press on the monitor would hit it and lead to the start.
    const mark = document.querySelector<HTMLElement>(".mark"); clearTimeout(landing); if (mark) { if (dark) mark.inert = true; else landing = window.setTimeout(() => { mark.inert = false; }, 1000); }
    for (const el of document.querySelectorAll<HTMLElement>(".trace, .trace-short")) el.inert = all;
    if (!dark) { if (kept && document.activeElement === document.body) kept.focus({ preventScroll: true }); kept = undefined; } // the keyboard goes on where it was
  }
  const bar = document.querySelector<HTMLElement>(".bar")!.style, corner = new T.Vector3();
  /** The part whose section is showing needs no label and takes nobody back to its start. The USB stick can still be pushed in. */
  const already = (part: { id: string; go?: string }) => part.id !== "port" && part.go === document.documentElement.dataset.here;
  // The way into the showroom: the camera flies to the dark strip on the graphics card until its circuit fills the screen.
  const NEAR = 0.187, gate = inTower(-0.95, -0.7595, 2.25), into = inTower(0, -1, 0).sub(inTower(0, 0, 0)), track = circuit(false), tunnel = new T.Scene(), half = NEAR * V;
  track.u.plane.value.makeBasis(inTower(1, 0, 0).sub(inTower(0, 0, 0)).multiplyScalar(half), new T.Vector3(0, half, 0), into).setPosition(gate); track.lines.material.depthTest = false;
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(DARK).convertLinearToSRGB() }, k: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform vec3 c; uniform float k; void main() { gl_FragColor = vec4(c, k); }" }));
  veil.frustumCulled = false; veil.renderOrder = 10; tunnel.add(veil, track.lines);
  let dive = within === "shop" ? 1 : 0, diveTo = dive, asleep = false, landed: (() => void) | undefined;
  const flyTo = (to: number, now: boolean) => new Promise<void>((done) => { asleep = false; diveTo = to; if (now) dive = to; landed = done; last = 0; wake(); });
  // The way to the About page: straight at the monitor until its glass is larger than the window. The desktop on it is part of the page and grows along.
  let pass = within === "about" ? 1 : 0, passTo = pass, passed: (() => void) | undefined, nearly: (() => void) | undefined;
  const told = new Map<string, string>();
  /** Setting a style makes the browser look at the page again, so only when it really changed. */
  const tell = (on: CSSStyleDeclaration, key: string, value: string) => { if (told.get(key) !== value) { told.set(key, value); on.setProperty(key, value); } };
  function draw(dt: number) {
    if (dive !== diveTo) dive = clamp(dive + (diveTo ? dt / 1.25 : -dt / 1.2), 0, 1);
    track.u.time.value = performance.now() / 1000;
    if (dive === 1) { // inside: only the circuit is left to draw
      camera.position.copy(gate).addScaledVector(into, NEAR); camera.near = 0.05; camera.lookAt(gate); camera.setViewOffset(W, H, 0, 0, W, H);
      track.u.wipe.value = track.u.opacity.value = veil.material.uniforms.k.value = 1; renderer.render(tunnel, camera); return;
    }
    let y = at;
    if (still.matches) { // No travel: cut to the part whose section is on screen.
      const part = [...stops].reverse().find((s) => s.part !== "inside" && scrollY >= (marks[s.part]?.[0] ?? 0) - innerHeight * 0.5) ?? stops[0];
      y = part.part === "top" ? 0 : (part.part === "join" ? keys.at(-1)! : keys.find((k) => k.stop.part === part.part)!).y;
    }
    locate(y);
    if (hop > 0) { // fly straight from the last view to a part far away, in a gentle arc
      hop = Math.max(0, hop - dt / span);
      const left = ease(hop), swing = Math.sin(left * Math.PI) * bow;
      for (let j = 0; j < 10; j++) now[j] += (origin[j] - now[j]) * left;
      now[3] += front.x * swing; now[4] += front.y * swing; now[5] += front.z * swing;
    }
    far = still.matches ? +menu : clamp(far + (menu ? dt * 1.15 : -dt * 1.4), 0, 1);
    const away = ease(far);
    if (away) for (let j = 0; j < 10; j++) now[j] += (whole[j] - now[j]) * away;
    if (pass !== passTo) pass = clamp(pass + (passTo ? dt / 0.65 : -dt / 0.8), 0, 1);
    if (pass) { // slowly at first, then through it without stopping; the way back is the same, so it can turn round anywhere
      const q = shots.monitor.at, k = pass ** 2.2, length = Math.hypot(now[3], now[4], now[5]), last = 0.8 * Math.min(1.6425, 2.92 * H / W) / V, by = (Math.min(length, last) / length) ** k;
      now[0] += (q.x - now[0]) * k; now[1] += (q.y - now[1]) * k; now[2] += (q.z - now[2]) * k;
      for (const j of [3, 4, 5]) now[j] *= by; now[6] *= 1 - k; now[7] *= 1 - k; now[8] *= 1 - k;
    }
    if (nearly && (passTo ? pass > 0.8 : pass < 0.3)) { const f = nearly; nearly = undefined; f(); }
    if (dive) { // closer by the same share every moment, so the speed feels even; the aim moves over with it
      const k = ease(dive), to = way3.set(now[3], now[4], now[5]), from = to.length(), length = from * (NEAR / from) ** (k ** 1.15), share = (length - NEAR) / (from - NEAR);
      to.divideScalar(from).lerp(into, ease(clamp(k * 1.25, 0, 1))).normalize();
      now[0] = gate.x + (now[0] - gate.x) * share; now[1] = gate.y + (now[1] - gate.y) * share; now[2] = gate.z + (now[2] - gate.z) * share;
      now[3] = to.x * length; now[4] = to.y * length; now[5] = to.z * length; now[6] *= share; now[7] *= share; now[8] *= 1 - k; rush = Math.max(rush, 2.2 * k);
      track.u.wipe.value = ease(clamp((dive - 0.12) / 0.72, 0, 1)); track.u.opacity.value = ease(clamp((dive - 0.12) / 0.4, 0, 1)); veil.material.uniforms.k.value = 0.55 * ease(clamp((dive - 0.55) / 0.3, 0, 1)) + 0.45 * ease(clamp((dive - 0.84) / 0.16, 0, 1));
    }
    const near = (v: number, to: number, speed: number) => (still.matches ? to : v + clamp(to - v, -dt * speed, dt * speed));
    top = through("top", y); arrived = through("about", y);
    // Looking at the power button does not press it: the computer comes on when it is pressed, or once the camera heads for the monitor.
    if (!closing && top > 0.74) switched = true;
    const powered = still.matches || switched;
    if (switched && arrived > -0.04 && !hop) pressed = true; // it has begun to start: going back now does not stop it
    // Only changed where both ways lie on top of each other, so the camera never jumps.
    if (direct !== switched && (top < 0.02 || arrived > -0.04) && !closing) { direct = switched; document.documentElement.classList.toggle("direct", direct); measure(); }
    glow = near(glow, +powered, 2.4);
    const on = ease(glow); // the menu shows the computer as it is, on or off
    // Not pressed, it waits for the camera to face the screen. It is done once you have moved past it.
    const starting = boot < BOOT, before = boot;
    boot = still.matches || arrived > 1.02 ? BOOT : !powered ? 0 : boot >= BOOT ? boot : Math.min(boot + dt, pressed || (arrived > -0.04 && !hop) ? BOOT : 0.5);
    fresh = boot >= BOOT && before < HANDOVER && !still.matches && !opening ? 0 : Math.min(1, fresh + dt / 0.5);
    if (boot >= BOOT && powered && (top >= 0.4 || !still.matches)) ran = true;
    if (starting && boot >= BOOT && (Math.abs(arrived - 0.5) < 0.6 || (pressed && top < 0.4)) && !far) started();
    if (!on) { awake.clear(); filled = -1; seated = false; }
    if (closing) {
      const gone = stay ? through("top", scrollY) > 0.9 : performance.now() > turning && Math.abs(through("about", scrollY) - 0.5) > 0.8;
      if (gone || (far && !stay && closing < CLOSE)) { closing = 0; closed = undefined; } // scrolled away, or opened the menu: keep it running
      else if (!hop && (!far || closing < CLOSE) && (stay || Math.abs(arrived - 0.5) < 0.8)) closing = Math.max(0, closing - dt);
      if (!closing && closed) { boot = 0; ran = switched = pressed = false; kept = undefined; closed(); closed = undefined; if (!stay) leap(); } // straight back, never past the button, which would start it again
    }
    const root = document.documentElement.classList;
    root.toggle("closing", closing > 0); root.toggle("powered", ran); root.toggle("booting", arrived > -0.3 && boot > 0 && boot < HANDOVER && !still.matches);
    lock(!still.matches && (closing > 0 || (boot > 0 && boot < BOOT)), closing > 0);
    const inside = ease(clamp((through("inside", y) - 0.1) / 0.5, 0, 1)) * (1 - ease(clamp((through("join", y) + 0.31) / 0.27, 0, 1)));
    night.value = near(night.value, aim.night, 0.6);
    const lit = night.value > 0.5 ? hours.night : hours.day;
    if (lit) scene.environment = lit.reflections;
    // Far lightning: a soft glow now and then, never a strobe, and none with reduced motion.
    if (sky.storm && !still.matches && clock > strike) { flash = 1; strike = clock + 14 + Math.random() * 18; }
    flash = Math.max(0, flash - dt * 0.9);
    outdoors.update(sky, still.matches ? 20 : clock, still.matches ? 1 : 1 - Math.exp(-dt * 1.5), flash, night.value);
    scene.environmentIntensity = T.MathUtils.lerp(0.25 + 0.75 * Math.min(1.1, (shade.value.r + shade.value.g + shade.value.b) / 2.4), 1, night.value);
    air.weather(night.value, outdoors.look.beam, outdoors.look.sun);
    lightsIn = !litUp ? 0 : Math.min(1, lightsIn + dt * 2); power.value = on * lightsIn; renderer.toneMappingExposure = (outdoors.look.exposure + 0.22 * flash) * T.MathUtils.lerp(now[9], 1, night.value * 0.5);
    room.value = 1 - 0.12 * on * clamp(1 - through("join", y) , 0, 1);
    look.set(now[0], now[1], now[2]);
    camera.position.set(now[3], now[4], now[5]);
    const d = camera.position.length();
    // The first view holds still, so nothing slides off the outline. Once they travel on, the camera is never quite still.
    loose += (Math.max(away, ease(clamp(through("top", y) * 2, 0, 1))) - loose) * (1 - Math.exp(-dt * 3));
    const drift = still.matches ? 0 : d * 0.006 * loose, pull = ease(clamp(clock - 1.2, 0, 1)); // the pointer waits until the outline has gone
    const reach = T.MathUtils.lerp(0.4, 1, T.MathUtils.smoothstep(d, 5, 16)); // wide views swing around the desk, close ones only lean
    const free = ((1 - dive) * (1 - pass)) ** 2; // no swaying while it aims
    // While a window on the monitor is dragged the camera holds still, or everything on the screen would shimmer.
    const loosely = document.documentElement.classList.contains("dragging") ? 0 : Math.min(1, dt * 14);
    sway.x += (nudge.x * d * reach * pull + Math.sin(clock * 0.45) * drift - sway.x) * loosely; sway.y += (nudge.y * d * reach * pull + Math.sin(clock * 0.6 + 1) * drift - sway.y) * loosely;
    camera.position.x += sway.x * free; camera.position.y += sway.y * free; camera.position.setLength(d).add(look);
    camera.lookAt(look);
    camera.near = clamp(d * 0.03, 0.05, 1); // from far away the screen and its frame need the finer depth
    camera.setViewOffset(W, H, -now[6] * W, -now[7] * H, W, H);
    if (away && spots) {
      camera.updateMatrixWorld();
      spots(Object.fromEntries(Object.entries(spot).map(([k, v]) => { corner.copy(v).project(camera); return [k, [(corner.x + 1) / 2 * W, (1 - corner.y) / 2 * H]]; })));
    }
    document.documentElement.classList.toggle("finale", !still.matches && through("join", y) > 0.6);
    tell(host.style, "--dim", now[8].toFixed(2));

    // Memory is written stick by stick and holds, the network card reports the real request, the drive lights when it is read.
    const writing = through("work", y) > -0.05 && through("work", y) < 1.05 ? clamp(Math.floor(through("work", y) * 3), 0, 2) : -1;
    const idle = Math.max(0.12 + 0.08 * night.value, 0.3 * far), glide = still.matches ? 1 : 1 - Math.exp(-dt * 7);
    ask = Math.max(0, ask - dt / 0.6); read = Math.max(0, read - dt / 1.1); picked = Math.max(0, picked - dt / 0.8); sent = Math.max(0, sent - dt / 1.2);
    const working = (name: string, n: number) => {
      if (still.matches) return 1;
      if (name.startsWith("glow_ram")) return n === 3 ? (seated ? 1 : idle) : n > filled ? idle : writing < 0 || seated ? 0.85 : n === writing ? 1 : 0.42;
      if (name === "glow_net0") return awake.has("announcements") && facts.net === "ok" ? 1 : idle;
      if (name === "glow_net1") return Math.max(idle, awake.has("announcements") ? Math.sin(ask * Math.PI) : 0);
      if (name === "glow_wifi") return awake.has("connect") ? 0.7 + 0.8 * Math.sin(sent * Math.PI) : idle;
      if (name === "glow_gpu") return awake.has("shop") ? 0.6 + 0.9 * Math.sin(picked * Math.PI) : idle;
      if (name === "glow_ssd") return awake.has("files") ? 0.35 + 0.65 * Math.min(1, read * 2) * (0.5 + 0.5 * Math.sin(clock * 26)) : idle;
      return 1;
    };
    const ease2 = (name: string, to: number) => { const v = level.get(name) ?? to, next = v + (to - v) * (name === "glow_ssd" || name === "glow_net1" || name === "glow_gpu" || name === "glow_wifi" ? 1 : glide); level.set(name, next); return next; };
    screens.screen_pump?.color.setScalar(on ? ease2("pump", still.matches || awake.has("officers") ? 1 : 0.4) : 1);
    lamps.update();
    for (const g of glows) {
      const n = +g.name.slice(-1);
      // Off, the ring around the power button only breathes once the camera is there.
      const k = Math.max(on * ease2(g.name, working(g.name, n)), g.name === "glow_power" ? (1 - on) * ease(clamp((top - 0.35) / 0.2, 0, 1)) * (0.14 + 0.1 * Math.sin(clock * 2.4)) : 0);
      if (g.name === "lamp") continue; // the desk lamp comes on by itself at night
      g.m.color.copy(g.color).multiplyScalar(k * (1 + (g.name === "glow_gpu" ? 2.6 : 1.2) * Math.min(1, dive * 2.5))).addScalar(0.02);
      const cool = Math.max(0, 1 - k); g.m.color.r *= 1 - 0.34 * cool; g.m.color.g *= 1 - 0.18 * cool; g.m.color.b *= 1 + 0.25 * cool; // unlit is blue, not grey
    }
    if (!still.matches) for (const s of spin) s.o.rotateZ(s.speed * (on + rush * 4) * dt);
    rush = Math.max(0, rush - dt * 0.35); beat = Math.max(0, beat - dt * 1.6);
    lamp.intensity += ((held ? (held.id === "power" && !ran ? 1 : 2.5) : wired ? 1.2 + 3 * night.value : 0) + beat * 18 - lamp.intensity) * Math.min(1, dt * 9);
    flow.update(clock, still.matches ? 0 : on, awake);
    // Checked on every frame, because the parts also move under a resting pointer.
    const was = held;
    if (menu || busy()) chosen = undefined;
    held = busy() || (menu && far < 0.9) ? undefined : mouse ? find(...mouse) : chosen;
    if (held && (menu ? !held.go || held.go === "power" : already(held))) held = undefined;
    const asking = (!held || held.id === "case" || held.id === "power") && !busy() && atButton() && calm() > 300; // here the button itself says what it does
    if (asking) held = find.part("power");
    const fixed = held && (asking || held === chosen), state = held && `${held.id}${ran}${!!fixed}`;
    if (held?.id !== was?.id) for (const a of document.querySelectorAll("[data-part-link]")) a.classList.toggle("hot", !!held && menu && a.getAttribute("data-part-link") === held.go);
    if (held?.id !== was?.id) since = performance.now();
    if (state !== shownState) {
      shownState = state; root.toggle("on-part", !!held && !fixed); hint.classList.toggle("show", !!held && !menu); hint.classList.toggle("pick", !!fixed);
      if (held) { hint.textContent = held.id === "power" && ran ? "Turn off" : held.label; hintWidth = hint.offsetWidth; lamp.position.copy(held.at); }
    }
    if (held && fixed) { // for a finger: the label stands still next to what was pressed, and can be pressed itself
      let [x, y] = tapped;
      if (asking) { camera.updateMatrixWorld(); corner.copy(button).project(camera); x = knob[0] = (corner.x + 1) / 2 * W; y = knob[1] = (1 - corner.y) / 2 * H; }
      const above = !asking && y > 150 * u;
      tell(hint.style, "translate", `${Math.round(clamp(x - hintWidth / 2, 12 * u, Math.max(12 * u, innerWidth - hintWidth - 56 * u)))}px ${Math.round(above ? y - 78 * u : Math.min(y + (asking ? 44 : 30) * u, innerHeight - 60 * u))}px`);
    } else if (held && mouse) tell(hint.style, "translate", `${Math.min(mouse[0] + 18 * u, innerWidth - hintWidth - 12 * u)}px ${mouse[1] > innerHeight - 64 * u ? mouse[1] - 48 * u : mouse[1] + 20 * u}px`);
    point(y, dt);
    counted = still.matches ? 1 : awake.has("officers") || ran ? Math.min(1, counted + dt / 0.9) : 0;
    paintScreens();
    if (drive && rest) {
      const plug = still.matches ? 1 : ease(clamp((through("join", y) - 0.08) / 0.34, 0, 1));
      if (plug === 1 && on && !seated && !still.matches) { seated = true; filled = 2; for (const id of route) awake.add(id); rush = 1; } // the whole computer answers, once
      drive.position.copy(rest).addScaledVector(way, -0.5 - 0.88 * plug);
      drive.visible = through("join", y) > -0.55;
    }
    (glass.material as T.MeshStandardMaterial).opacity = 0.2 * (1 - inside); glass.visible = inside < 0.99;

    // The page sets its About text inside the monitor, so it needs the monitor's place on screen.
    const a = Math.abs(through("about", y) - 0.5) < 1.5;
    if (a) {
      camera.updateMatrixWorld();
      const q = shots.monitor.at; corner.set(q.x - 2.92, q.y + 1.6425, q.z).project(camera);
      const l = (corner.x + 1) / 2, tp = (1 - corner.y) / 2; corner.set(q.x + 2.92, q.y - 1.6425, q.z).project(camera);
      for (const [k, v] of [["--sx", l * W], ["--sy", tp * H], ["--sw", ((corner.x + 1) / 2 - l) * W], ["--sh", ((1 - corner.y) / 2 - tp) * H]] as const) tell(bar, k, `${Math.round(v)}px`);
      // The desktop is a flat page element, so it is tilted to match the screen's four corners.
      const [p0, p1, p2, p3] = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => { corner.set(q.x + 2.92 * x, q.y + 1.6425 * z, q.z).project(camera); return [(corner.x + 1) / 2 * W, (1 - corner.y) / 2 * H]; });
      const ax = p1[0] - p2[0], ay = p1[1] - p2[1], bx = p3[0] - p2[0], by = p3[1] - p2[1], cx = p0[0] - p1[0] + p2[0] - p3[0], cy = p0[1] - p1[1] + p2[1] - p3[1], den = ax * by - bx * ay;
      const g = (cx * by - bx * cy) / den, h = (ax * cy - cx * ay) / den, dw = deskWidth, dh = dw * 0.5625;
      if (desktop) tell(desktop.style, "--tilt", `matrix3d(${[(p1[0] - p0[0] + g * p1[0]) / dw, (p1[1] - p0[1] + g * p1[1]) / dw, 0, g / dw, (p3[0] - p0[0] + h * p3[0]) / dh, (p3[1] - p0[1] + h * p3[1]) / dh, 0, h / dh, 0, 0, 1, 0, p0[0], p0[1], 0, 1].map((v) => +v.toFixed(7)).join()})`);
      corner.set(q.x + 2.92, q.y - 1.6425, q.z).project(camera);
      tell(bar, "--logo", (((corner.x + 1) / 2 - l) * W * 0.25 / (68 * u)).toFixed(2));
    }
    air.update(still.matches ? 20 : clock, H * ratio); decor?.update(still.matches ? 20 : clock, T.MathUtils.lerp(Math.min(1, (shade.value.r + shade.value.g + shade.value.b) / 3), 0.3, night.value));
    // Blur grows as the camera moves close to a part.
    const focus = camera.position.distanceTo(look);
    behind.draw(scene, camera, clamp(0.42 * (1 / focus - 1 / (focus + 9)), 0.002, 0.045), W / H);
    renderer.render(scene, camera);
    if (dive) { renderer.autoClear = false; renderer.render(tunnel, camera); renderer.autoClear = true; }
  }
  let opening = true, dragging = 0, decor: Decor | undefined;
  /** Decorations for a holiday, when there is one. */
  async function celebrate() {
    const id = holidayNow(); if (!id) return;
    const { decorate } = await import("./decor"), d = await decorate(scene, id, { small, night, paint: free, lantern: once("lantern", () => lampshade(new T.MeshBasicMaterial({ side: T.DoubleSide }))) });
    if (dead) return d.dispose();
    decor = d; wake();
  }
  /** What the first view did not need. */
  async function later() {
    logo.src = "/logo.webp";
    const lights = await Promise.all(names.map((n) => light(`${n}-on`)));
    for (const t of lights) { await new Promise((k) => setTimeout(k, 60)); if (!dead) renderer.initTexture(t); } // one at a time, so no frame has to wait for all
    if (dead) return lights.forEach((t) => t.dispose());
    lights.forEach((t, i) => { t.channel = maps[i].channel; maps[i].dispose(); maps[i] = t; }); litUp = true;
    scene.traverse((o) => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m?.userData?.group !== undefined) m.lightMap = maps[m.userData.group]; });
    wake(); void celebrate().catch(console.error); // without decorations nothing is missing
  }
  function tick(t: number) {
    frame = 0;
    if (dead || turned()) return;
    const real = last ? (t - last) / 1000 : 0.016, dt = Math.min(0.1, last ? (t - last) / 1000 : 0.016); last = t; clock += dt;
    if (innerWidth !== width) { width = innerWidth; resize(); } // the page has already moved, and the size is reported only after this picture
    const wait = performance.now() < turning && !still.matches;
    if (!wait && !still.matches && !far && !hop && Math.abs(scrollY - at) > innerHeight * 2.5) leap();
    // Chosen in the menu before the camera was back: on from where it is, not back first and past every part on the way.
    if (!wait && !still.matches && far && !menu && Math.abs(scrollY - at) > innerHeight * 0.3) { leap(1, 0); far = 0; }
    if (!wait) at = still.matches || far > 0.9 ? scrollY : T.MathUtils.lerp(at, scrollY, 1 - Math.exp(-dt * 9));
    if (Math.abs(at - scrollY) < 0.4) at = scrollY;
    const k = 1 - Math.exp(-dt * 2.6); nudge.x += (nudge.tx - nudge.x) * k; nudge.y += (nudge.ty - nudge.y) * k;
    // Before the picture is drawn, because a changed canvas is empty. Slow device: first save on the blurred room, where it does not show, and only at the very end on the computer itself.
    if (real < 0.6 && !document.hidden) {
      seen++; slow += real;
      if (seen === 45) {
        const each = slow / seen; seen = slow = 0;
        if (each > (saving < 2 ? 0.0195 : 0.026) && saving < 4) { saving++; if (saving > 2) resize(); else sizeRoom(); }
        else if (each > 0.06 && saving === 4 && ++dragging === 3) tooSlow();
      }
    }
    // Someone already reading the desktop does not have to watch it start.
    if (opening && through("about", at) > -0.04) { boot = BOOT; glow = 1; switched = true; if (through("about", at) < 1.02 && !menu) started(); }
    draw(dt);
    if (settle && (dive === 1 || (menu ? far === 1 : !far && !hop && Math.abs(at - scrollY) < innerHeight * 0.15))) arrive();
    if (landed && dive === diveTo) { landed(); landed = undefined; }
    if (passed && pass === passTo) { const f = passed; passed = undefined; f(); }
    if (opening) { opening = false; shownFirst(); void later().catch(console.error); }
    if (!still.matches) wake();
  }
  function wake() { if (!frame && !dead && !asleep && !(resting && !opening) && !turned() && !document.hidden) frame = requestAnimationFrame(tick); }
  const sizeRoom = () => { const soft = [0.5, 0.4, 0.3, 0.3, 0.3][saving] * ratio; behind.size(Math.round(W * soft), Math.round(H * soft)); };
  let fitted = "";
  /** Says whether the canvas changed: then it is empty until it is drawn again. */
  function resize() {
    if (turned()) return false;
    W = host.clientWidth; H = host.clientHeight; tall = W / H < 1; u = unit();
    if (!W || !H) return false;
    // Sharp up to about four million points; a 4K screen gets no more, it would only be slower.
    // A browser zoomed in shows few but large pixels: there it is still drawn with about a million points. Zoomed out it needs less than one for each.
    ratio = Math.min(devicePixelRatio, Math.max([small ? 1.75 : 2, 1.5, 1.15][Math.max(0, saving - 2)], pointed ? Math.sqrt(1e6 / (W * H)) : 0), Math.max(1, Math.sqrt(4e6 / (W * H))));
    const fit = `${W} ${H} ${ratio}`, changed = fit !== fitted, reshaped = !still.matches && !!fitted && fitted.split(" ")[0] !== `${W}`; fitted = fit;
    // Turned or resized: src/lib/navigate.ts puts the page back at its place a little later. Until then the camera stays at the same point of the journey.
    if (reshaped) {
      if (!halt || performance.now() >= turning) {
        let i = 0; while (i < keys.length - 2 && at > keys[i + 1].y) i++;
        const resting = keys.find((k) => k.rest && Math.abs(k.y - at) < 3); // a pixel beside its stop would be many in a larger window
        halt = resting && resting !== keys.at(-1) ? { stop: resting.stop, part: 0 } : { stop: keys[i].stop, part: (at - keys[i].y) / (keys[i + 1].y - keys[i].y) };
      }
      turning = performance.now() + 900; chosen = undefined;
    }
    if (changed) { renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); sizeRoom(); camera.aspect = W / H; camera.updateProjectionMatrix(); track.size(W, H, ratio, u); shownState = ""; }
    measure(); wake();
    return changed;
  }
  const pointer = (e: PointerEvent) => { if (e.pointerType !== "mouse" || still.matches) return; nudge.tx = (e.clientX / innerWidth - 0.5) * 0.16; nudge.ty = (e.clientY / innerHeight - 0.5) * -0.08; wake(); };
  // In the open menu the computer itself can be pressed too, next to the labels.
  const idle = (e: Event) => asleep || covered || dive > 0 || pass > 0 || !!(e.target as HTMLElement).closest?.(menu ? "a, button" : "a, button, dialog, input, .officer, .desktop, .panel, .invite, .work ul, h1, h2, h3, p");
  const over = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; mouse = idle(e) ? undefined : [e.clientX, e.clientY]; wake(); };
  let from: [number, number] | undefined, touch = false;
  function shutDown(done: () => void) {
    if (still.matches || dead || closing) return !!closing;
    stay = through("top", scrollY) < 0.75; closing = CLOSE; closed = stay ? () => {} : done;
    if (!stay && Math.abs(through("about", scrollY) - 0.5) > 0.6) document.querySelector<HTMLAnchorElement>('[data-part-link="about"]')?.click();
    wake(); return true;
  }
  let hurried = -1e4;
  function flick() {
    const now = performance.now(), hasty = now - hurried < 1200;
    if (busy() || hasty) hurried = now; // pressed again and again while it starts: that is not a wish to turn it off
    if (still.matches || dead || busy() || hasty) return;
    if (switched) shutDown(() => {}); else { switched = pressed = true; beat = 1; lamp.position.copy(button); wake(); }
  }
  const go = (part: NonNullable<typeof held>) => {
    mouse = chosen = undefined; wake();
    if (part.go === "power") flick();
    else document.querySelector<HTMLAnchorElement>(`[data-part-link="${part.go}"]`)?.click();
  };
  const press = (e: MouseEvent) => {
    const on = e.target as HTMLElement;
    if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) return; // a drag is not a press
    if (hint.contains(on)) { if (held && !busy()) go(held); return; }
    let part = idle(e) || getSelection()?.toString() ? undefined : find(e.clientX, e.clientY);
    // Close to the power button is good enough there, and the case around it does nothing.
    if (part && atButton()) { if (Math.hypot(e.clientX - knob[0], e.clientY - knob[1]) < 36 * u) part = find.part("power"); else if (part.id === "case") part = undefined; }
    if (!part || (menu ? !part.go || part.go === "power" : already(part)) || (still.matches && part.go === "power")) { chosen = undefined; wake(); return; }
    lamp.position.copy(part.at); beat = 1; wake();
    if (menu) return go(part);
    if (busy()) return;
    if (!part.go) { rush = 1; chosen = undefined; return; }
    if (part.id === "port" && Math.abs(through("join", at) - 0.25) < 0.3) { scrollTo({ top: marks.join[1], behavior: "smooth" }); return; } // already there: push it in
    // A press leads away only when the label has said where to. The power button is what its view asks for.
    if (part.go === "power" || (held?.id === part.id && e.timeStamp - since > 350)) return go(part);
    since = performance.now(); // pressing again and again is not reading
    if (touch) { mouse = undefined; chosen = part; tapped = [e.clientX, e.clientY]; } else mouse = [e.clientX, e.clientY];
  };
  const down = (e: PointerEvent) => { from = [e.clientX, e.clientY]; touch = e.pointerType !== "mouse"; if (touch) mouse = undefined; };
  const fingers = (e: TouchEvent) => { finger = e.touches.length > 0; if (!finger) moved = Math.min(moved, performance.now() - 480); };
  const touches = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
  const scrolled = () => { moved = performance.now(); chosen = undefined; wake(); };
  // Pointing at a file makes the drive read it, and at a way to reach us makes the antenna send.
  const open = (e: Event) => { const li = (e.target as HTMLElement).closest?.<HTMLElement>("#files li, #connect li"); if (li && li !== row) { if (li.closest("#files")) read = 1; else sent = 1; wake(); } if (li || e.type === "focusin") row = li ?? undefined; };
  document.addEventListener("pointerover", open); document.addEventListener("focusin", open);
  addEventListener("pointermove", over, { passive: true }); addEventListener("click", press); addEventListener("pointerdown", down, { passive: true, capture: true });
  for (const t of touches) addEventListener(t, fingers, { passive: true });
  const shown = () => { last = 0; wake(); };
  const upright = onTurned(() => { if (turned() || dead) return; last = 0; if (resize() && !opening && !asleep && !resting) draw(0); wake(); });
  addEventListener("scroll", scrolled, { passive: true }); addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("visibilitychange", shown); still.addEventListener("change", resize);
  // Drawn again at once, so turning the phone never shows an empty picture. The heading counts too: the first view makes room for it.
  const ro = new ResizeObserver(() => { if (resize() && !opening && !asleep && !resting) draw(0); }), title = document.querySelector("#top h1");
  ro.observe(host); ro.observe(document.body); if (title) ro.observe(title);
  document.fonts.addEventListener("loadingdone", resize); // another font can change its width without changing its box
  void document.fonts.ready.then(() => { drawn = dialState = ""; if (!dead) wake(); });
  if (host.isConnected) host.append(canvas);
  resize();
  renderer.compile(scene, camera); renderer.compile(tunnel, camera);

  return {
    /** Flies into the graphics card, or is there at once. Its circuit keeps running until the showroom takes over. */
    enter: (now: boolean) => flyTo(1, now),
    /** Something else covers the computer: draw nothing. */
    sleep() { asleep = true; cancelAnimationFrame(frame); frame = 0; arrive(); },
    /** Shows the circuit again, as the showroom left it. */
    surface: () => flyTo(1, true),
    /** Flies back out to the part the page is at. */
    leave: (now: boolean) => flyTo(0, now),
    /** Flies through the glass of the monitor, or back out of it. Called again half way it turns round there. `near`: the glass fills the window, or is about to stand still again. */
    through: (into: boolean, now: boolean, near?: () => void) => new Promise<void>((done) => { asleep = false; passTo = +into; if (now) pass = passTo; nearly = near; passed?.(); passed = done; last = 0; wake(); }),
    /** Shows the goodbye on the monitor, then calls back. Returns false when there is nothing to show. */
    shutDown,
    /** The power button: on or off, and the camera stays where it is. While it starts or shuts down it does nothing. */
    power: flick,
    setFacts(f: Facts) { if (f.net === "ask" && facts.net !== "ask") ask = 1; facts = f; wake(); },
    /** "wires": pulls back to the whole computer and reports where each part is on screen; `done` is called once, when the camera has arrived there or back at its part.
        "panel": something solid is coming down over it. The camera stays, and nothing can be pressed. */
    setMenu(look: MenuLook, report: typeof spots, done: () => void) {
      menu = look === "wires"; spots = report; chosen = undefined; if (resting) last = 0; covered = look === "panel"; resting = false;
      settle = covered ? undefined : done; wake();
    },
    /** The panel is down: draw nothing until it goes up. Not before, or the picture may be missing for a moment while the panel still moves. */
    rest() { if (covered) { resting = true; if (!opening) { cancelAnimationFrame(frame); frame = 0; } } },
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
      dead = true; cancelAnimationFrame(frame); ro.disconnect(); upright(); landed?.(); passed?.(); decor?.dispose(); lamps.dispose(); track.dispose(); veil.geometry.dispose(); veil.material.dispose();
      document.removeEventListener("pointerover", open); document.removeEventListener("focusin", open);
      removeEventListener("pointermove", over); removeEventListener("click", press); hint.remove(); flow.dispose(); thought.dispose(); line.remove(); document.documentElement.classList.remove("on-part", "booting", "closing", "powered", "direct", "finale");
      removeEventListener("scroll", scrolled); removeEventListener("pointerdown", down, { capture: true }); for (const t of touches) removeEventListener(t, fingers); lock(false, false); removeEventListener("pointermove", pointer); document.removeEventListener("visibilitychange", shown); still.removeEventListener("change", resize); document.fonts.removeEventListener("loadingdone", resize);
      scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.Points) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
      [...air.textures, art, ...maps, big.map, dial.map, blank, ...Object.values(hours).flatMap((h) => [h.reflections, ...h.maps])].forEach((t) => t.dispose());
      behind.dispose(); canvas.remove(); renderer.dispose();
    },
  };
}
