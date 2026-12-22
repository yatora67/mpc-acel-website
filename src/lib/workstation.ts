import * as T from "three";
import { hardware } from "./hardware";

function displayPanel(scene: T.Scene, gold: string) {
  const display = document.createElement("canvas");
  display.width = 1920;
  display.height = 1080;
  const ctx = display.getContext("2d")!;
  ctx.fillStyle = "#030c24";
  ctx.fillRect(0,0,1920,1080);
  ctx.strokeStyle = "#154385";
  for(let x=0;x<1920;x+=48) for(let y=0;y<1080;y+=48) ctx.strokeRect(x,y,2,2);
  ctx.fillStyle = "#ebfaff";
  ctx.font = '700 505px "Archivo Variable",sans-serif';
  ctx.textAlign="center";
  ctx.fillText("ACEL",960,650);
  ctx.font = '600 42px "Archivo Variable",sans-serif';
  ctx.fillText("MPC    /    COMPUTER ENGINEERING",960,196);
  ctx.fillStyle=gold;
  ctx.fillRect(225,162,38,38);
  ctx.fillRect(1657,162,38,38);
  const map = new T.CanvasTexture(display);
  const surface = new T.PlaneGeometry(5.68,2.63);
  const film = new T.ShaderMaterial({
    uniforms:{ image:{value:map}, time:{value:0} },
    vertexShader:`
      varying vec2 vUv;
      varying vec3 reflection;
      void main(){
        vUv=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        reflection=reflect(normalize(p.xyz),normalMatrix*normal);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D image;
      uniform float time;
      varying vec2 vUv;
      varying vec3 reflection;
      void main(){
        vec2 p=vUv*2.-1.;
        vec3 col=texture2D(image,vUv).rgb;
        // Oscilloscope traces and a spectrum strip, confined to the display.
        float x=vUv.x, y=vUv.y;
        float px=max(.002,fwidth(y));
        vec3 glow=mix(vec3(.12,.87,1.),vec3(.71,.19,1.),x);
        if(y<.39){
          for(int i=0;i<10;i++){
            float phase=float(i)*.24;
            float wave=.208+.071*sin(x*10.-time*1.7+phase)
                        +.046*cos(x*16.+time-phase)+.023*sin(phase*2.+time);
            float d=abs(y-wave);
            vec3 tint=i==5 ? vec3(1.,.71,.14) : glow;
            col+=tint*(.072*exp(-d*55.)+.61*(1.-smoothstep(0.,px*1.35,d)));
          }
          float bar=floor(x*64.);
          float level=.028+.016*sin(bar*.63+time*3.)+.011*sin(bar*2.-time*5.);
          if(y<level && fract(x*64.)<.68) col+=glow*.84;
        }
        float pulse=fract(time*.22);
        col+=glow*.19*exp(-abs(x-pulse)*13.)*smoothstep(.37,.53,y);
        float lines=1.-smoothstep(.002,.005,fwidth(vUv.y));
        col*=1.-.14*lines*(.5+.5*cos(vUv.y*1508.));
        col*=1.-.16*dot(p,p);
        float panel=1.-smoothstep(.04,.06,abs(reflection.y+.32*reflection.x-.23));
        col+=vec3(.45,.72,1.)*(.12*panel+.14)*pow(abs(p.x),3.);
        gl_FragColor=vec4(col,1.);
      }`
  });
  const glass=new T.Mesh(surface,film);
  glass.position.set(0,0.14,0.116);
  scene.add(glass);
  return {map,film};
}

export function mountMonitor(host: HTMLElement, station: HTMLElement, fail: () => void) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.04, 95);
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.addEventListener("webglcontextlost",fail);
  const gold = getComputedStyle(host).getPropertyValue("--gold").trim();
  const animateRig=hardware(scene,gold);
  const {map,film}=displayPanel(scene,gold);

  scene.background=new T.Color(0x040b22);
  scene.fog=new T.FogExp2(0x040b22,0.018);
  const floor=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardMaterial({
    color:0x152355,roughness:0.43,metalness:0.28
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=-2.26;
  scene.add(floor);
  const wall=new T.Mesh(new T.PlaneGeometry(90,70),new T.MeshStandardMaterial({color:0x142e92}));
  wall.position.z=-10;
  scene.add(wall);

  // Lighting stays fixed in world space, so the shadow atlas only needs one render.
  scene.add(new T.HemisphereLight(0xaccdff,0x5965ad,0.75));
  const key=new T.DirectionalLight(0xffeed8,2.35);
  key.position.set(-4,8,4);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-7,right:7,top:6,bottom:-6,near:0.1,far:26});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=0.009;
  key.shadow.bias=-0.0003;
  key.shadow.radius=3;
  scene.add(key);
  scene.traverse(o=>{
    if(o instanceof T.Mesh && o.material.isMeshStandardMaterial) {
      o.castShadow=o!==floor && o!==wall && !o.material.transparent;
      o.receiveShadow=true;
    }
  });
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const rim=new T.PointLight(0x547eff,125);
  rim.position.set(3,2.6,-3.4);
  const back=new T.PointLight(0x327dff,260);
  back.position.set(-4,0,-7.5);
  const bounce=new T.PointLight(0x679aff,2);
  bounce.position.set(0,-1.3,1.12);
  scene.add(rim,back,bounce);

  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const links = Array.from(station.querySelectorAll<HTMLElement>("[data-part]"));
  const anchors = [
    new T.Vector3(-2.12, 0.84, 0.13), new T.Vector3(4.25, 0.42, 0.4),
    new T.Vector3(-0.56,-1.9,1.6), new T.Vector3(2.18,-1.9,1.5)
  ];
  // Project the hardware bounds too, so taps anywhere on a part follow its link.
  const bounds = [
    [-2.91,-1.3,-0.11,2.91,1.52,0.12],
    [3.45,-2.22,-2.81,5.28,1.89,0.44],
    [-2.46,-2.26,0.92,1.66,-1.91,2.32],
    [1.85,-2.26,0.97,2.51,-1.9,2.01]
  ].map(([x,y,z,X,Y,Z])=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(X,Y,Z)));
  const projection = new T.Matrix4();
  const hit = new T.Box3();
  const screen = new T.Vector3();
  const light = new T.PointLight(gold, 2, 2.8);
  scene.add(light);
  let distance=13, progress=0, target=0, frame=0, previous=0;
  let horizontal=0, vertical=0, dx=0, dy=0, visible=true;
  const focus=new T.Vector3();
  let idle=0;
  function draw(now:number) {
    const t=progress;
    const index = Math.round(t*3);
    const hovered = links.findIndex(link=>link.classList.contains("selected"));
    light.position.copy(anchors[hovered<0 ? index : hovered]);
    light.position.y+=0.39;
    light.position.z+=0.4;
    const seconds=reduced.matches ? 0 : now/1000;
    film.uniforms.time.value=seconds;
    animateRig(seconds,t);
    const yaw=0.47*Math.cos(t*Math.PI*1.45)+horizontal;
    const pitch=0.32+0.36*T.MathUtils.smoothstep(t,0.28,0.88)+vertical;
    const radius=distance*(1-0.075*Math.sin(t*Math.PI));
    focus.set(1.35,-0.35-0.25*t,0);
    camera.position.setFromSphericalCoords(radius,Math.PI/2-pitch,yaw).add(focus);
    camera.lookAt(focus);
    renderer.render(scene,camera);
    // Project each physical control into the same viewport as the canvas.
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    links.forEach((link,i)=>{
      hit.copy(bounds[i]).applyMatrix4(projection);
      link.style.setProperty("--hit", [
        50-50*hit.max.y, 50-50*hit.max.x, 50+50*hit.min.y, 50+50*hit.min.x
      ].map(n=>n.toFixed(2)+"%").join(" "));
      screen.copy(anchors[i]).project(camera);
      link.style.setProperty("--x", (50+50*screen.x)+"%");
      link.style.setProperty("--y", (50-50*screen.y)+"%");
      link.classList.toggle("lit",i===index && hovered<0);
    });
    host.classList.add("ready");
  }
  // Exponential damping follows both touch scrolling and mouse-wheel steps.
  function animate(now:number) {
    frame=0;
    const dt=previous ? Math.max(0, (now-previous)/1000) : 0;
    previous=now;
    const follow=reduced.matches?1:1-Math.exp(-dt*12);
    progress=T.MathUtils.lerp(progress,target,follow);
    horizontal+=(dx-horizontal)*follow;
    vertical+=(dy-vertical)*follow;
    if (Math.abs(progress-target)<0.001) progress=target;
    if(!visible) return;
    draw(now);
    if(progress!==target || Math.abs(dx-horizontal)+Math.abs(dy-vertical)>0.0005) wake();
    else if(!reduced.matches) idle=window.setTimeout(wake, 32);
  }
  function wake() {
    clearTimeout(idle);
    if(!frame) frame=requestAnimationFrame(animate);
  }
  function scrub() {
    const range=station.offsetHeight-host.clientHeight;
    const t=T.MathUtils.clamp(-station.getBoundingClientRect().top/Math.max(1,range-1),0,1);
    if(!frame) previous=performance.now();
    target=reduced.matches?0:t;
    wake();
  }
  function point(e:PointerEvent) {
    if(reduced.matches || e.pointerType!=="mouse") return;
    if(!frame) previous=performance.now();
    dx=(e.clientX/innerWidth-0.5)*0.19;
    dy=(0.5-e.clientY/innerHeight)*0.11;
    wake();
  }
  reduced.addEventListener("change",scrub);
  window.addEventListener("pointermove",point);
  window.addEventListener("scroll",scrub,{passive:true});
  const resize=new ResizeObserver(()=>{
    const w=host.clientWidth,h=host.clientHeight;
    if(!w || !h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    distance=Math.max(h<540 ? 16.2 : 15.7,16.4/camera.aspect+1);
    renderer.setSize(w,h,false);
    scrub();
  });
  resize.observe(host);
  const visibility=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) scrub();
  });
  visibility.observe(host);
  return {
    dispose(){
      visibility.disconnect();
      reduced.removeEventListener("change",scrub);
      window.removeEventListener("pointermove",point);
      window.removeEventListener("scroll",scrub);
      clearTimeout(idle);
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost",fail);
      canvas.remove();
      const resources=new Set<T.BufferGeometry|T.Material|T.Texture>([map]);
      scene.traverse(o=>{
        if(o instanceof T.Mesh) {
          if(o instanceof T.InstancedMesh) o.dispose();
          resources.add(o.geometry);
          resources.add(o.material);
          if(o.material.map) resources.add(o.material.map);
        }
      });
      resources.forEach(r=>r.dispose());
      key.shadow.dispose();
      renderer.dispose();
    }
  };
}
