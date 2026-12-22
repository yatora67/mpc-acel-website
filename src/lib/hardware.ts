import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Dimensions are relative to the display, with the work surface at y = -2.26.
export function hardware(scene: T.Scene, gold: string) {
  const clay = 0x252a40, rim = 0x1c2144, black = 0x111421, blue = 0x234fe5;
  const materials = new Map<number | string, T.MeshStandardMaterial>();
  const shapes = new Map<string,T.BufferGeometry>();
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number|string,r=0) {
    const id = [w,h,d,r].join();
    if (!shapes.has(id)) shapes.set(id,r ? new RoundedBoxGeometry(w,h,d,2,r) : new T.BoxGeometry(w,h,d));
    if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:0.47}));
    const mesh = new T.Mesh(shapes.get(id),materials.get(color));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }
  // Batch repeated geometry (keycaps and grille slots) into one draw per finish.
  function batch() {
    const groups = new Map<string,T.Mesh[]>();
    for (const o of scene.children) {
      if (!(o instanceof T.Mesh)) continue;
      const id = o.geometry.uuid + o.material.uuid;
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id)!.push(o);
    }
    for (const group of groups.values()) {
      if(group.length<3) continue;
      const {geometry,material}=group[0];
      const copies=new T.InstancedMesh(geometry,material,group.length);
      group.forEach((mesh,i)=>{
        mesh.updateMatrix();
        copies.setMatrixAt(i,mesh.matrix);
        scene.remove(mesh);
      });
      scene.add(copies);
    }
  }
  function decal(canvas:HTMLCanvasElement,w:number,h:number,x:number,y:number,z:number) {
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }

  const cyan = 0x42eaff, violet = 0xb44aff;
  const lights = new Map<number,T.MeshBasicMaterial>();
  function strip(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    if (!lights.has(color)) lights.set(color,new T.MeshBasicMaterial({color}));
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),lights.get(color));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }

  // Slim ultrawide display on a forked stand.
  box(0,0.11,0,5.82,2.83,0.22,black,0.065);
  box(0,0,-0.34,0.37,1.12,0.58,rim,0.08);
  box(0,-1.22,-0.42,0.26,1.98,0.32,black,0.04);
  for (const side of [-1,1]) {
    box(side*0.77,-2.19,-0.14,1.87,0.14,0.19,black,0.04).rotation.y=-side*0.48;
    strip(side*0.77,-2.164,-0.045,1.79,0.017,0.02,cyan).rotation.y=-side*0.48;
    strip(side*2.39,-1.246,0.112,0.79,0.016,0.01,cyan);
  }
  box(0,-2.19,-0.75,0.26,0.14,0.96,black,0.03);

  // Glass-sided tower. The three fans share a luminous ring and blade geometry.
  const rotors:T.Group[]=[];
  const ring=new T.TorusGeometry(0.51,0.038,8,80);
  const clock = { value: 0 };
  const neon = new T.ShaderMaterial({
    uniforms: { clock },
    vertexShader: `
      varying vec2 point;
      void main() {
        point = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 point;
      uniform float clock;
      void main() {
        float phase=atan(point.y,point.x)+clock;
        vec3 rgb=.55+.45*cos(phase+vec3(0.,2.094,4.189));
        gl_FragColor=vec4(rgb,1.);
      }`
  });
  const blade=new T.CircleGeometry(1,18);
  const tint=new T.MeshBasicMaterial({color:0x364bb4});
  const hub=new T.CircleGeometry(0.135,32);
  const fanCenter=new T.MeshBasicMaterial({color:0x0c132c});
  function fan(x:number,y:number,z:number,scale=1,side=false) {
    const frame=new T.Group();
    frame.position.set(x,y,z);
    frame.rotation.y=side?Math.PI/2:0;
    frame.scale.setScalar(scale);
    const spin=new T.Group();
    for(let j=0;j<9;j++){
      const angle=j*Math.PI*2/9;
      const fin=new T.Mesh(blade,tint);
      fin.scale.set(0.214,0.081,1);
      fin.position.set(Math.cos(angle)*0.29,Math.sin(angle)*0.29,0);
      fin.rotation.z=angle+0.49;
      spin.add(fin);
    }
    const axis=new T.Mesh(hub,fanCenter);
    axis.position.z=0.018;
    const inner=new T.Mesh(ring,neon);
    inner.scale.setScalar(0.28);
    inner.position.z=0.022;
    frame.add(spin,axis,inner,new T.Mesh(ring,neon));
    rotors.push(spin);
    scene.add(frame);
  }
  box(4.25,-0.15,-1.25,1.6,4.08,3.12,black,0.07);
  box(4.25,-2.21,-1.25,1.32,0.1,2.89,black);
  for(const y of [-1.43,-0.18,1.07]) fan(4.25,y,0.39);
  strip(3.55,-0.14,0.32,0.018,3.87,0.02,violet);
  strip(4.95,-0.14,0.32,0.018,3.87,0.02,cyan);
  box(5.06,0.15,-1.24,0.032,3.12,2.89,rim);
  fan(5.14,1.08,-2.05,0.88,true);
  fan(5.14,0.7,-0.92,0.59,true);
  for(let i=0;i<3;i++) strip(5.14,0.7,-0.48+i*0.12,0.05,1.16,0.054,i===1?violet:cyan);
  box(5.14,-0.33,-1.19,0.15,0.45,2.54,black,0.02);
  strip(5.224,-0.34,-1.2,0.02,0.046,2.39,violet);
  for(let i=0;i<22;i++) box(5.1,-0.95,-2.36+i*0.102,0.08,0.38,0.044,black);
  for(const z of [-2.757,0.257]) box(5.15,-0.12,z,0.24,3.95,0.064,black);
  for(const y of [-2.07,1.83]) box(5.15,y,-1.25,0.24,0.064,3.02,black);
  const glass=box(5.26,-0.12,-1.25,0.024,3.95,3.02,0x5875aa);
  glass.material.transparent=true;
  glass.material.opacity=0.16;
  glass.material.depthWrite=false;
  glass.material.roughness=0.15;
  strip(5.28,-1.78,-1.25,0.016,0.025,2.73,cyan);
  for(const [x,color] of [[3.6,violet],[5.1,cyan]]) {
    const glow=new T.PointLight(color,3.7,3.4);
    glow.position.set(x,-1.43,0.76);
    scene.add(glow);
  }

  // Mechanical keyboard with printed key legends in a single transparent layer.
  box(-0.4,-2.17,1.62,4.12,0.18,1.4,clay,0.065);
  box(-0.4,-2.076,1.62,3.99,0.04,1.29,black,0.017);
  const keys=document.createElement("canvas");
  keys.width=1960;
  keys.height=650;
  const print=keys.getContext("2d")!;
  print.font='600 41px "Archivo Variable",sans-serif';
  print.textAlign="center";
  const rows=["~1234567890-+←","↹QWERTYUIOP[]|","⇪ASDFGHJKL;'↵ ","⇧ ZXCVBNM,./↑⇧","⌃◇⌥       ←↓→ "];
  rows.forEach((row,j)=>{
    for(let i=0;i<14;i++){
      if(j===4 && i>3 && i<10) continue;
      const space=j===4 && i===3;
      const accent=i===0 && j===0 || i===12 && j===2;
      const dark=i===0 || i===13 || j===4 && !space;
      box(-2.22+(space?6:i)*0.28,-1.993,1.12+j*0.25,space?1.934:0.26,0.16,0.23,accent?gold:dark?blue:clay,0.037);
      print.fillStyle=accent?"#171922":"#bcfaff";
      print.fillText(row[i],70+i*140,80+j*130);
    }
  });
  decal(keys,3.92,1.25,-0.4,-1.912,1.62).rotation.x=-Math.PI/2;
  box(2.18,-2.13,1.49,0.64,0.26,1.04,black,0.12);
  box(2.18,-2.055,1.49,0.65,0.3,1.04,clay,0.145);
  box(2.18,-1.906,1.26,0.014,0.008,0.27,black);
  box(2.18,-1.9,1.34,0.081,0.079,0.19,black,0.035);

  for(let i=0;i<14;i++){
    const light=new T.Color(cyan).lerp(new T.Color(violet),i/13).getHex();
    strip(-2.22+i*0.28,-2.157,2.326,0.28,0.034,0.012,light);
    for(let j=0;j<4;j++) strip(-2.22+i*0.28,-2.022,1.245+j*0.25,0.28,0.016,0.016,light);
  }
  strip(2.18,-2.078,1.994,0.46,0.022,0.02,cyan);
  // A continuous RGB edge around the desk mat, matching the keyboard.
  box(0,-2.254,1.62,6.36,0.012,1.97,black);
  for(let i=0;i<42;i++){
    const color=new T.Color().setHSL(i/42,1,0.55).getHex();
    strip((i-20.5)*0.15,-2.243,2.58,0.15,0.018,0.034,color);
  }
  batch();

  // Static ambient occlusion where the hardware meets the desk.
  const contact=document.createElement("canvas");
  contact.width=contact.height=1024;
  const shade=contact.getContext("2d")!;
  shade.translate(512,512);
  shade.scale(100,100);
  for(const [x,z,w,d] of [[0,-0.59,0.27,0.68],[4.25,-1.25,1.62,3.12],[-0.4,1.62,4.12,1.4],[2.18,1.49,0.62,1]]) {
    for(const blur of [8,36,92]) {
      shade.shadowColor="rgba(0,0,10,0.93)";
      shade.shadowBlur=blur;
      shade.fillRect(x-w/2,z-d/2,w,d);
    }
  }
  decal(contact,10.24,10.24,0,-2.259,0).rotation.x=-Math.PI/2;

  function cable(points:number[][], radius:number, color:number) {
    const curve = new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    scene.add(new T.Mesh(new T.TubeGeometry(curve,96,radius,10,false),
      new T.MeshStandardMaterial({color,roughness:0.38})));
  }
  cable([[2.18,-2.12,1],[2.36,-2.22,0.42],[3.08,-2.22,-0.3],[3,-2.22,-1.58],[3.9,-2.22,-1.58]],0.034,black);
  cable([[-1.94,-2.15,1],[-2.27,-2.2,0.39],[-3.8,-2.2,0.45],[-4.45,-2.2,-0.92],[-3.2,-2.2,-1.4],[0,-2.2,-0.77]],0.05,black);
  cable([[0,-1.98,-0.52],[1.2,-2.2,-1.5],[2.8,-2.2,-2.7],[4,-2.2,-2.8]],0.052,black);
  const leds = [...lights.values()];
  return (time:number, progress:number) => {
    clock.value=time;
    rotors.forEach(rotor=>rotor.rotation.z=-time*1.8-progress*7);
    leds.forEach((led,i)=>led.color.setHSL((time*0.095+i/leds.length)%1,1,0.58));
  };
}
