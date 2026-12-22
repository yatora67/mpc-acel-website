import * as T from "three";
import { hardware } from "./hardware";

function crt(scene: T.Scene, gold: string) {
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
  for(let i=0;i<46;i++) {
    ctx.beginPath();
    for(let x=0;x<=1920;x+=4) {
      const y=760+i*4+67*Math.sin(x/218+i*0.063)+40*Math.sin(x/122-i*0.052);
      ctx.lineTo(x,y);
    }
    ctx.strokeStyle=i===14?gold:i%4===0?"#78dfff":"#3465ff";
    ctx.lineWidth=i===14?6:2;
    ctx.stroke();
  }
  const map = new T.CanvasTexture(display);
  const surface = new T.PlaneGeometry(4.68,2.63,64,40);
  const pos = surface.attributes.position;
  for(let i=0;i<pos.count;i++) {
    pos.setZ(i,0.16*(1-(pos.getX(i)/2.34)**2)*(1-(pos.getY(i)/1.315)**2));
  }
  surface.computeVertexNormals();
  // Convex phosphor glass. Fade out fine lines before they alias at phone sizes.
  const film = new T.ShaderMaterial({
    uniforms:{ image:{value:map}, signal:{value:0} },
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
      uniform float signal;
      varying vec2 vUv;
      varying vec3 reflection;
      void main(){
        vec2 p=vUv*2.-1.;
        vec3 col=texture2D(image,vUv).rgb;
        float lines=1.-smoothstep(.002,.005,fwidth(vUv.y));
        col*=1.-.14*lines*(.5+.5*cos(vUv.y*1508.));
        col+=vec3(.24,.46,.95)*exp(-abs(vUv.y-signal)*48.)*.32;
        col*=1.-.16*dot(p,p);
        float panel=1.-smoothstep(.04,.06,abs(reflection.y+.32*reflection.x-.23));
        col+=vec3(.45,.72,1.)*(.12*panel+.14)*pow(abs(p.x),3.);
        gl_FragColor=vec4(col,1.);
      }`
  });
  const glass=new T.Mesh(surface,film);
  glass.position.set(0,0.14,0.116);
  scene.add(glass);
  return {film,map};
}

export function mountMonitor(host: HTMLElement, station: HTMLElement, finish: () => void) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.04, 95);
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.addEventListener("webglcontextlost",finish);
  const gold = getComputedStyle(host).getPropertyValue("--gold").trim();
  hardware(scene,gold);
  const {film,map}=crt(scene,gold);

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
      o.castShadow=o!==floor && o!==wall;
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
  const smooth=T.MathUtils.smoothstep;
  let distance=13, progress=0, target=0, frame=0, previous=0;
  let horizontal=0, vertical=0, dx=0, dy=0, entering=false;
  const focus=new T.Vector3();
  function draw() {
    const t=progress;
    station.style.setProperty("--labels",String(1-smooth(t,0.03,0.32)));
    station.style.setProperty("--flash",String(smooth(t,0.88,1)));
    const orbit=1-smooth(t,0,0.68);
    const yaw=(0.44+horizontal)*orbit;
    const pitch=(0.29+vertical)*orbit;
    const radius=T.MathUtils.lerp(distance,0.34,T.MathUtils.smootherstep(t,0.11,1));
    focus.set(0,0.14-0.53*orbit,-0.26*orbit);
    camera.position.setFromSphericalCoords(radius,Math.PI/2-pitch,yaw).add(focus);
    camera.lookAt(focus);
    film.uniforms.signal.value=1.1-t*1.5;
    renderer.render(scene,camera);
  }
  // Exponential damping follows both touch scrolling and mouse-wheel steps.
  function animate(now:number) {
    frame=0;
    const dt=previous ? Math.max(0, (now-previous)/1000) : 0;
    previous=now;
    const follow=reduced.matches?1:1-Math.exp(-dt*12);
    progress=entering ? Math.min(1,progress+dt/1.85) : T.MathUtils.lerp(progress,target,follow);
    horizontal+=(dx-horizontal)*follow;
    vertical+=(dy-vertical)*follow;
    if (!entering && Math.abs(progress-target)<0.001) progress=target;
    if(progress>=1) return finish();
    draw();
    if(entering || progress!==target || Math.abs(dx-horizontal)+Math.abs(dy-vertical)>0.0005) wake();
  }
  function wake() {
    if(!frame) frame=requestAnimationFrame(animate);
  }
  function scrub() {
    const range=document.documentElement.scrollHeight-innerHeight;
    const t=T.MathUtils.clamp(scrollY/Math.max(1,range-1),0,1);
    if(!frame) previous=performance.now();
    target=reduced.matches?Math.floor(t):t;
    wake();
  }
  function point(e:PointerEvent) {
    if(reduced.matches || e.pointerType!=="mouse") return;
    if(!frame) previous=performance.now();
    dx=(e.clientX/innerWidth-0.5)*0.19;
    dy=(0.5-e.clientY/innerHeight)*0.11;
    wake();
  }
  window.addEventListener("pointermove",point);
  window.addEventListener("scroll",scrub,{passive:true});
  const resize=new ResizeObserver(()=>{
    const w=host.clientWidth,h=host.clientHeight;
    if(!w || !h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    distance=Math.max(h<540 ? 15.4 : 13.65,11.9/camera.aspect+1);
    renderer.setSize(w,h,false);
    scrub();
  });
  resize.observe(host);
  return {
    enter(){
      if(reduced.matches) return finish();
      previous=performance.now();
      entering=true;
      wake();
    },
    dispose(){
      window.removeEventListener("pointermove",point);
      window.removeEventListener("scroll",scrub);
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost",finish);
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
