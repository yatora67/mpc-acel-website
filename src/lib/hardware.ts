import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Dimensions are relative to the display, with the work surface at y = -2.26.
export function hardware(scene: T.Scene, gold: string) {
  const clay = 0xf5eee2, rim = 0xaea598, black = 0x111421, stone = 0xbbb6ae;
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

  // Oak grain follows the length of the desk and shelves.
  const grain=document.createElement("canvas");
  grain.width=1024;
  grain.height=512;
  const g=grain.getContext("2d")!;
  g.fillStyle="#cf9964";
  g.fillRect(0,0,1024,512);
  for(let i=0;i<1700;i++) {
    const y=i*0.23;
    g.strokeStyle=i%3 ? "#6e34152f" : "#ffe6ba54";
    g.beginPath();
    for(let x=0;x<=1024;x+=8) g.lineTo(x,y+3*Math.sin(x/145+y/14)+Math.cos(x/53+y/7));
    g.stroke();
  }
  const oak=new T.CanvasTexture(grain);
  oak.colorSpace=T.SRGBColorSpace;
  oak.anisotropy=8;
  const wood=0xffffff;
  box(0,-2.38,0.4,15,0.24,5.36,wood,0.035).material.map=oak;
  box(0,-2.24,1.53,6.6,0.04,2.34,0x28252a,0.018);
  for(const side of [-1,1]){
    box(side*5.8,-4.64,0.3,2.74,4.28,4.9,rim);
    for(let i=0;i<4;i++) {
      box(side*5.8,-3.07-i*1.04,2.8,2.72,1,0.1,clay);
      box(side*5.8,-2.71-i*1.04,2.86,0.84,0.07,0.03,black);
    }
    box(side*4.48,3.17,-1.81,7.24,0.18,1.36,wood,0.02);
    box(side*3.67,-1.45,-0.36,0.93,1.62,1.16,clay,0.05);
    for(const [y,r] of [[-1.59,0.341],[-0.99,0.112]]) {
      const cone=new T.Mesh(new T.CylinderGeometry(r,r,0.075,48),materials.get(black) ?? new T.MeshStandardMaterial({color:black}));
      cone.rotation.x=Math.PI/2;
      cone.position.set(side*3.67,y,0.24);
      scene.add(cone);
      const dome=new T.Mesh(new T.SphereGeometry(r*0.45,24,14),new T.MeshStandardMaterial({color:0x292830}));
      dome.position.set(side*3.67,y,0.255);
      scene.add(dome);
    }
    const lampX=side<0 ? -4.9 : 6.93;
    const lamp=new T.Mesh(new T.CylinderGeometry(0.36,0.38,0.86,40),new T.MeshBasicMaterial({color:0xfff6da}));
    lamp.position.set(lampX,-1.12,-0.52);
    scene.add(lamp);
    const bulb=new T.PointLight(0xffb45d,6,4);
    bulb.position.copy(lamp.position);
    scene.add(bulb);
    for(const x of [-0.21,0.21]) box(lampX+x,-1.86,-0.49,0.067,0.8,0.07,wood);
  }
  // Monitor arm, hinges and light bar
  box(0,0.11,0,5.82,2.83,0.22,black,0.065);
  box(1.28,-1.01,-0.41,0.22,2.15,0.23,black,0.025).rotation.z=0.88;
  box(2.07,-1.94,-0.41,0.23,0.64,0.25,black);
  box(2.07,-2.18,-0.41,0.86,0.16,0.7,black,0.04);
  box(0,1.55,0,0.45,0.17,0.26,black);
  box(0,1.65,0.1,3.42,0.1,0.16,black,0.045);
  box(0,1.617,0.182,3.28,0.018,0.01,0xffe3ab).material.emissive.set(0xffdb9c);

  // Framed circuit prints and reference books.
  for(const [i,x] of [-6,-4.1,3.43,5.44].entries()){
    const art=document.createElement("canvas");
    art.width=480; art.height=640;
    const c=art.getContext("2d")!;
    c.fillStyle="#f9f4e8"; c.fillRect(0,0,480,640);
    c.strokeStyle=i%2?"#243454":"#393731";
    c.lineWidth=3;
    for(let j=0;j<36;j++){
      const a=38+j*11,b=80+Math.sin(j/6+i)*44;
      c.beginPath(); c.moveTo(a,40); c.lineTo(a,b);
      c.lineTo(440-a,b+Math.abs(440-2*a)); c.lineTo(440-a,532); c.stroke();
    }
    c.fillStyle="#171921"; c.font='600 34px "Archivo Variable",sans-serif';
    c.fillText(["LOGIC","SIGNAL","MEMORY","POWER"][i],36,600);
    box(x,4.4,-2.29,1.78,2.28,0.09,black);
    decal(art,1.68,2.18,x,4.4,-2.24);
  }
  [gold,black,clay,0xa34025,0x374859].forEach((color,i)=>{
    const height=1.25+0.19*Math.sin(i*2);
    box(1.36+i*0.2,3.26+height/2,-1.88,0.19,height,0.85,color);
    box(1.36+i*0.2,3.55,-1.45,0.15,0.038,0.01,rim);
  });
  const leaf=new T.SphereGeometry(1,10,7);
  function plant(x:number,y:number,z:number,trail:boolean) {
    const pot=new T.Mesh(new T.CylinderGeometry(0.51,0.39,0.86,32),new T.MeshStandardMaterial({color:trail?black:clay}));
    pot.position.set(x,y+0.43,z);
    scene.add(pot);
    const greens=[0x203e20,0x476834,0x74893b].map(color=>new T.MeshStandardMaterial({color}));
    for(let i=0;i<54;i++){
      const angle=i*2.4, r=0.18+((i*17)%31)*0.027;
      const frond=new T.Mesh(leaf,greens[i%3]);
      frond.position.set(x+Math.cos(angle)*r,y+1.02+(1-r)*(trail?0.86:1.58),z+Math.sin(angle)*r);
      frond.scale.set(0.16,0.34,0.036);
      frond.rotation.set(Math.sin(angle),angle,0.9*Math.sin(i*4));
      if(trail && i<18) {
        frond.position.set(x-0.46+Math.sin(i*2.5)*0.2,y+1-i*0.131,z+0.89);
        frond.rotation.set(0.2,0.3,i%2?0.76:-0.76);
        frond.scale.set(0.125,0.21,0.04);
      }
      scene.add(frond);
    }
  }
  plant(-2.04,3.26,-1.8,true);
  plant(-6.12,-2.26,0,false);
  box(-4.44,-2.17,1.72,1.43,0.18,1.99,0x673825,0.055).rotation.y=-0.15;
  box(-4.04,-2.07,1.79,0.055,0.025,2,black).rotation.y=-0.15;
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
      box(-2.22+(space?6:i)*0.28,-1.993,1.12+j*0.25,space?1.934:0.26,0.16,0.23,accent?gold:dark?stone:clay,0.037);
      print.fillStyle="#171922";
      print.fillText(row[i],70+i*140,80+j*130);
    }
  });
  decal(keys,3.92,1.25,-0.4,-1.912,1.62).rotation.x=-Math.PI/2;
  box(2.18,-2.13,1.49,0.64,0.26,1.04,black,0.12);
  box(2.18,-2.055,1.49,0.65,0.3,1.04,clay,0.145);
  box(2.18,-1.906,1.26,0.014,0.008,0.27,black);
  box(2.18,-1.9,1.34,0.081,0.079,0.19,black,0.035);

  batch();

  const start=scene.children.length;
  const cyan = 0x42eaff, violet = 0xb44aff;
  const lights = new Map<number,T.MeshBasicMaterial>();
  function strip(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    if (!lights.has(color)) lights.set(color,new T.MeshBasicMaterial({color}));
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),lights.get(color));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }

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

  // Mirror the glass panel toward the monitor and clear the rear wall.
  const tower=new T.Group();
  tower.add(...scene.children.slice(start));
  tower.scale.set(-0.91,0.91,0.91);
  tower.position.set(9.36,-0.203,0.65);
  scene.add(tower);
  return (time:number) => {
    clock.value=time;
    for(const rotor of rotors) rotor.rotation.z=-time*2.3;
  };
}
