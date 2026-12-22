import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const BOARD = 0x1534d1;
const GOLD = 0xffc23d;

function canvasTexture(size: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Same layout every visit, so the chip never changes shape between loads. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Builds the chip, opens it as `section` scrolls, and returns a cleanup function. */
export function mountChip(holder: HTMLElement, section: HTMLElement) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  holder.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-4, 8, 3);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const chip = new THREE.Group();
  scene.add(chip);

  const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.28 });
  const black = new THREE.MeshStandardMaterial({ color: 0x14182b, metalness: 0.2, roughness: 0.55 });

  // Package base and the gold legs around it.
  const base = new THREE.Mesh(new RoundedBoxGeometry(4, 0.32, 4, 4, 0.08), black);
  chip.add(base);
  const perSide = 14;
  const legs = new THREE.InstancedMesh(new RoundedBoxGeometry(0.13, 0.07, 0.62, 2, 0.025), gold, perSide * 4);
  const m = new THREE.Object3D();
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < perSide; i++) {
      const along = (i - (perSide - 1) / 2) * 0.255;
      const a = (s * Math.PI) / 2;
      m.position.set(Math.cos(a) * along + Math.sin(a) * 2.22, -0.1, -Math.sin(a) * along + Math.cos(a) * 2.22);
      m.rotation.set(0, a, 0);
      m.updateMatrix();
      legs.setMatrixAt(s * perSide + i, m.matrix);
    }
  }
  chip.add(legs);

  // The die: blocks of logic that glow once the lid lifts.
  const dieTexture = canvasTexture(1024, (c) => {
    const r = seeded(15);
    c.fillStyle = "#1b1303";
    c.fillRect(0, 0, 1024, 1024);
    const split = (x: number, y: number, w: number, h: number, depth: number) => {
      if (depth === 0 || (depth < 4 && r() < 0.14)) {
        c.fillStyle = `hsl(${36 + r() * 12} 100% ${18 + r() * 44}%)`;
        c.fillRect(x + 4, y + 4, w - 8, h - 8);
        c.fillStyle = "rgba(20,12,0,.55)";
        const step = 8 + Math.floor(r() * 3) * 5;
        if (w > h) for (let i = x + 10; i < x + w - 8; i += step) c.fillRect(i, y + 8, 3, h - 16);
        else for (let i = y + 10; i < y + h - 8; i += step) c.fillRect(x + 8, i, w - 16, 3);
        return;
      }
      const k = 0.32 + r() * 0.36;
      if (w > h) { split(x, y, w * k, h, depth - 1); split(x + w * k, y, w * (1 - k), h, depth - 1); }
      else { split(x, y, w, h * k, depth - 1); split(x, y + h * k, w, h * (1 - k), depth - 1); }
    };
    split(24, 24, 976, 976, 6);
  });
  const dieMaterial = new THREE.MeshStandardMaterial({
    map: dieTexture, emissiveMap: dieTexture, emissive: 0xffffff, emissiveIntensity: 0.2, metalness: 0.4, roughness: 0.35,
  });
  const die = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 2.2), dieMaterial);
  die.position.y = 0.2;
  chip.add(die);
  const glow = new THREE.PointLight(GOLD, 0, 7);
  glow.position.y = 0.7;
  chip.add(glow);

  // Lid, printed like a real part.
  const lidTexture = canvasTexture(1024, (c) => {
    c.fillStyle = "#1a2040";
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = "#eef1ff";
    c.font = '700 290px "Archivo Variable", sans-serif';
    c.fillText("ACEL", 90, 560);
    c.font = '600 80px "Archivo Variable", sans-serif';
    c.fillText("MPC", 98, 680);
    c.beginPath();
    c.arc(130, 130, 34, 0, Math.PI * 2);
    c.fill();
  });
  const lid = new THREE.Group();
  const lidBody = new THREE.Mesh(new RoundedBoxGeometry(3.7, 0.24, 3.7, 4, 0.08), black);
  const lidFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 3.5),
    new THREE.MeshStandardMaterial({ map: lidTexture, metalness: 0.2, roughness: 0.5 }),
  );
  lidFace.rotation.x = -Math.PI / 2;
  lidFace.position.y = 0.125;
  lid.add(lidBody, lidFace);
  chip.add(lid);

  // Board traces leaving every leg, plus small parts around the chip.
  const traceMat = new THREE.MeshStandardMaterial({ color: 0x4d6bff, metalness: 0.3, roughness: 0.5 });
  const traces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.02, 1), traceMat, perSide * 4);
  const r = seeded(77);
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < perSide; i++) {
      const along = (i - (perSide - 1) / 2) * 0.255;
      const a = (s * Math.PI) / 2, len = 1.2 + r() * 2.6, out = 2.5 + len / 2;
      m.position.set(Math.cos(a) * along + Math.sin(a) * out, -0.16, -Math.sin(a) * along + Math.cos(a) * out);
      m.rotation.set(0, a, 0);
      m.scale.set(1, 1, len);
      m.updateMatrix();
      traces.setMatrixAt(s * perSide + i, m.matrix);
    }
  }
  chip.add(traces);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xc9d2ff, roughness: 0.6 });
  for (const [x, z, turn] of [[-3.5, -2.9, 0], [-2.9, -3.5, 1], [3.4, -3.1, 1], [3.5, 2.8, 0], [-3.4, 3.1, 1], [2.8, 3.6, 0]]) {
    const part = new THREE.Group();
    part.add(new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.22, 0.3, 2, 0.03), ceramic));
    for (const side of [-1, 1]) {
      const end = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.24, 0.32, 2, 0.03), gold);
      end.position.x = side * 0.22;
      part.add(end);
    }
    part.position.set(x, -0.05, z);
    part.rotation.y = (turn * Math.PI) / 2;
    chip.add(part);
  }
  const fog = new THREE.Fog(BOARD, 1, 2);
  scene.fog = fog;

  const pointer = { x: 0, y: 0 };
  let px = 0, py = 0, open = 0, frame = 0, visible = true;

  const progress = () => {
    const box = section.getBoundingClientRect();
    return THREE.MathUtils.clamp(-box.top / Math.max(1, box.height - innerHeight), 0, 1);
  };
  const resize = () => {
    const w = holder.clientWidth, h = holder.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the chip and its pins inside narrow portrait screens.
    camera.zoom = Math.min(1, 1.6 * w / h);
    const far = w < h ? 20 : 14.5;
    fog.near = far;
    fog.far = far * 1.8;
    camera.position.set(0, far * 0.72, far * 0.72);
    // Portrait: chip sits high. Landscape: chip sits to the right of the title.
    camera.setViewOffset(w, h, w < h ? 0 : -w * 0.21, w < h ? h * 0.03 : h * 0.1, w, h);
    camera.lookAt(0, 0.3, 0);
    camera.updateProjectionMatrix();
  };
  const render = () => {
    const target = reduced ? 0.45 : progress();
    open += (target - open) * (reduced ? 1 : 0.12);
    px += (pointer.x - px) * 0.06;
    py += (pointer.y - py) * 0.06;
    const lift = THREE.MathUtils.smoothstep(open, 0.02, 0.9);
    lid.position.y = 0.36 + lift * 2.1;
    lid.rotation.set(-lift * 0.35, lift * 0.25, 0);
    chip.rotation.set(py * 0.12, -0.5 + open * 0.75 + px * 0.2, 0);
    dieMaterial.emissiveIntensity = 0.2 + lift * 1.5;
    glow.intensity = lift * 26;
    renderer.render(scene, camera);
  };
  const loop = () => {
    render();
    frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => { if (!reduced && !frame && visible && !document.hidden) frame = requestAnimationFrame(loop); };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  };

  const ro = new ResizeObserver(() => { resize(); render(); });
  ro.observe(holder);
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
  io.observe(section);
  document.addEventListener("visibilitychange", wake);
  addEventListener("pointermove", move, { passive: true });
  resize();
  render();
  wake();

  return () => {
    cancelAnimationFrame(frame);
    visible = false;
    ro.disconnect();
    io.disconnect();
    document.removeEventListener("visibilitychange", wake);
    removeEventListener("pointermove", move);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    dieTexture.dispose();
    lidTexture.dispose();
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
