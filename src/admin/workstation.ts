import * as T from "three";

export function mountMonitor(host: HTMLElement, station: HTMLElement, finish: () => void) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.05, 100);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.addEventListener("webglcontextlost", finish);

  const css = getComputedStyle(host);
  const color = (name: string) => css.getPropertyValue("--" + name).trim();
  const gold = color("gold"), ink = color("ink"), blue = color("board");
  const shell = "#e8ecff", trim = "#99aada";
  const desk = new T.Group();
  scene.add(desk, new T.HemisphereLight(0xffffff, 0x839aff, 1.65));
  const key = new T.DirectionalLight(0xfffaff, 2.15);
  key.position.set(-4, 7, 4);
  scene.add(key);

  // All the hardware shares one cube and one material per finish.
  const cube = new T.BoxGeometry();
  const paints = new Map<string, T.Material>();
  function block(x: number, y: number, z: number, w: number, h: number, d: number, paint: string) {
    if (!paints.has(paint)) paints.set(paint, new T.MeshStandardMaterial({ color: paint }));
    const mesh = new T.Mesh(cube, paints.get(paint));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    desk.add(mesh);
  }

  // CRT housing, pedestal, recessed glass and ventilation slots
  block(0,-2.13,-0.6, 3.9,0.22,2.15,trim);
  block(0,-1.88,-0.6, 2.5,0.36,1.55,ink);
  block(0,0,-1.42, 4.7,3.22,1.8,trim);
  block(0,0,-0.45, 5.4,3.55,0.9,shell);
  block(0,0.12,0, 5.02,2.99,0.07,trim);
  block(0,0.12,0.04, 4.86,2.84,0.07,ink);
  for (let i=0; i<17; i++) {
    block(-2.36+i*0.085,-1.56,0, 0.04,0.19,0.03,ink);
    block(2.35,1.35-i*0.085,-1.43, 0.02,0.042,1.25,ink);
  }
  block(2.19,-1.56,0, 0.48,0.2,0.16,gold);
  block(1.72,-1.56,0, 0.11,0.11,0.05,blue);
  block(-0.33,-2.17,1.52, 4.12,0.16,1.26,trim);
  for (let row=0; row<4; row++) {
    for (let col=0; col<14; col++) {
      if (row===3 && col>=4 && col<=9) continue;
      block(-2.15+col*0.28,-2.035,1.1+row*0.28,0.25,0.14,0.24,
        col===13 && row===2 ? gold : col===0 || col===13 ? blue : shell);
    }
  }
  block(-0.33,-2.035,1.94,1.64,0.14,0.24,shell);
  block(2.23,-2.12,1.31,0.57,0.25,0.91,shell);
  block(2.23,-1.98,1.12,0.08,0.06,0.26,blue);

  const display = document.createElement("canvas");
  display.width = 1440;
  display.height = 810;
  const ctx = display.getContext("2d")!;
  ctx.fillStyle = ink;
  ctx.fillRect(0,0,1440,810);
  ctx.fillStyle = blue;
  for (let x=0;x<1440;x+=36) for (let y=0;y<810;y+=36) ctx.fillRect(x,y,4,4);
  ctx.fillStyle = gold;
  ctx.fillRect(76,80,38,38);
  ctx.fillStyle = "white";
  ctx.font = '600 42px "Archivo Variable", sans-serif';
  ctx.fillText("MPC   /   COMPUTER ENGINEERING",140,114);
  ctx.font = '700 382px "Archivo Variable", sans-serif';
  ctx.fillText("ACEL",58,518);
  ctx.fillStyle = gold;
  ctx.fillRect(1130,483,204,35);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 14;
  ctx.stroke(new Path2D("M0 683H360L428 615H605V719H750V615H895V683H1440"));
  const texture = new T.CanvasTexture(display);
  texture.colorSpace = T.SRGBColorSpace;
  const glass = new T.Mesh(new T.PlaneGeometry(4.68,2.63), new T.MeshBasicMaterial({map:texture}));
  glass.position.set(0,0.12,0.08);
  desk.add(glass);

  let distance = 10, frame = 0, progress = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function draw(t: number) {
    progress = t;
    station.style.setProperty("--signal", String(1-Math.min(1,t*2)));
    station.style.setProperty("--labels", String(1-T.MathUtils.smoothstep(t,0.05,0.38)));
    station.style.setProperty("--flash", String(T.MathUtils.smoothstep(t,0.83,1)));
    const align = T.MathUtils.smoothstep(t,0,0.64);
    const zoom = T.MathUtils.smootherstep(t,0.18,1);
    desk.rotation.set(0.27*(1-align),-0.32*(1-align),0);
    desk.position.y = T.MathUtils.lerp(0.46,-0.12,align);
    camera.position.z = T.MathUtils.lerp(distance,0.16,zoom);

    renderer.render(scene,camera);
    if (t>=1) finish();
  }

  // Native scrolling lets touch, trackpad and keyboard reverse the camera.
  function scrub() {
    if (frame) return;
    const range = document.documentElement.scrollHeight - innerHeight;
    const ratio = T.MathUtils.clamp(scrollY / Math.max(1,range-1),0,1);
    draw(reduced.matches ? Math.floor(ratio) : ratio);
  }
  window.addEventListener("scroll",scrub,{passive:true});
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    distance = Math.max(12.6,10/camera.aspect+1);
    renderer.setSize(w,h,false);
    scrub();
  });
  resize.observe(host);
  return {
    enter() {
      if (reduced.matches) return finish();
      if (frame) return;
      const from = progress, start = performance.now();
      const advance = (now: number) => {
        const t = Math.min(1, from + Math.max(0,now-start)/1450);
        draw(t);
        if (t<1) frame = requestAnimationFrame(advance);
      };
      frame = requestAnimationFrame(advance);
    },
    dispose() {
      window.removeEventListener("scroll",scrub);
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost",finish);
      canvas.remove();
      cube.dispose();
      paints.forEach(p=>p.dispose());
      texture.dispose();
      glass.geometry.dispose();
      glass.material.dispose();
      renderer.dispose();
    },
  };
}
