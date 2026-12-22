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

export function mountMonitor(host: HTMLElement, station: HTMLElement, fail: () => void, show: (index: number) => void) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.04, 95);
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.addEventListener("webglcontextlost",fail);
  const gold = getComputedStyle(host).getPropertyValue("--gold").trim();
  hardware(scene,gold);
  const {map,film}=displayPanel(scene,gold);

  scene.background=new T.Color(0xeadfce);
  scene.fog=new T.FogExp2(0xeadfce,0.004);
  const floor=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardMaterial({
    color:0x655143,roughness:0.43,metalness:0.28
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=-6.8;
  scene.add(floor);
  const wall=new T.Mesh(new T.PlaneGeometry(90,70),new T.MeshStandardMaterial({color:0xe3d7c8}));
  wall.position.z=-2.52;
  scene.add(wall);

  // Lighting stays fixed in world space, so the shadow atlas only needs one render.
  scene.add(new T.HemisphereLight(0xfffaf5,0xe1d3c7,1.63));
  const key=new T.DirectionalLight(0xfff6ef,1.46);
  key.position.set(-4,6,9);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-7,right:7,top:6,bottom:-6,near:0.1,far:26});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=0.009;
  key.shadow.bias=-0.0003;
  key.shadow.radius=6;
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
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const links = Array.from(station.querySelectorAll<HTMLElement>("[data-part]"));
  const anchors = [
    new T.Vector3(-2.12, 0.84, 0.13), new T.Vector3(3.67,-1.21,0.3),
    new T.Vector3(-0.56,-1.9,1.6), new T.Vector3(2.18,-1.9,1.5)
  ];
  // Project the hardware bounds too, so taps anywhere on a part follow its link.
  const bounds = [
    [-2.91,-1.3,-0.11,2.91,1.52,0.12],
    [3.2,-2.26,-0.94,4.14,-0.64,0.29],
    [-2.46,-2.26,0.92,1.66,-1.91,2.32],
    [1.85,-2.26,0.97,2.51,-1.9,2.01]
  ].map(([x,y,z,X,Y,Z])=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(X,Y,Z)));
  const projection = new T.Matrix4();
  const hit = new T.Box3();
  const screen = new T.Vector3();
  const light = new T.PointLight(gold, 0.6, 2.8);
  scene.add(light);
  let distance=13, progress=0, target=0, frame=0, previous=0;
  let horizontal=0, vertical=0, dx=0, dy=0, visible=true;
  const focus=new T.Vector3();
  let idle=0;
  // Each leg spends its first half travelling and its second half at the feature.
  const stops = [
    [0,-0.52,0,0,0.19],
    [0,0.12,0,0.03,0.04],
    [3.67,-1.42,-0.12,0.37,0.18],
    [-0.4,-2,1.62,-0.12,1.24],
    [2.18,-2,1.49,0.52,0.88],
  ];
  let shown=-1;
  function draw(now:number) {
    const leg=progress*4;
    const index=Math.min(3,Math.floor(leg));
    const phase=leg-index;
    const blend=T.MathUtils.smootherstep(phase,0,0.56);
    const next=phase>=0.49 ? index : phase<0.08 ? index-1 : -1;
    if (shown!==next) {
      shown=next;
      show(next);
    }
    const mix=(n:number)=>T.MathUtils.lerp(stops[index][n],stops[index+1][n],blend);
    const amount=index===0 ? blend : 1;
    const portrait=camera.aspect<1;
    const radii=[distance,8,4.7,5,2.5];
    const widths=[0,6.4,2.7,4.8,1.9];
    const size=(n:number)=>Math.max(radii[n],widths[n]/(0.61*camera.aspect*(portrait?0.92:0.57)));
    const radius=T.MathUtils.lerp(size(index),size(index+1),blend);
    const yaw=mix(3)+horizontal*(1-0.75*amount);
    const pitch=mix(4)+vertical*(1-0.75*amount);
    focus.set(mix(0),mix(1),mix(2));
    const w=host.clientWidth,h=host.clientHeight;
    camera.setViewOffset(w,h,portrait?0:-w*0.175*amount,h*(portrait?0.175:0.06)*amount,w,h);
    host.classList.toggle("closeup",leg>0.1);
    const hovered = links.findIndex(link=>link.classList.contains("selected"));
    light.position.copy(anchors[hovered<0 ? index : hovered]);
    light.position.y+=0.39;
    light.position.z+=0.4;
    const seconds=reduced.matches ? 0 : now/1000;
    film.uniforms.time.value=seconds;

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
      link.classList.toggle("lit",i===(shown>=0?shown:index) && hovered<0);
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
    if(!visible && !reduced.matches) return;
    draw(now);
    if(progress!==target || Math.abs(dx-horizontal)+Math.abs(dy-vertical)>0.0005) wake();
    else if(!reduced.matches) idle=window.setTimeout(wake, 32);
  }
  function wake() {
    clearTimeout(idle);
    if(!frame) frame=requestAnimationFrame(animate);
  }
  function scrub() {
    const range=station.offsetHeight-innerHeight;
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
    distance=Math.max(h<540 ? 18.7 : 16.4,17.3/camera.aspect);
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
