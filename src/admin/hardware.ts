import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Dimensions are relative to the face of the tube, with the work surface at y = -2.26.
export function hardware(scene: T.Scene, gold: string) {
  const clay = 0xe3dfd2, rim = 0xaaa9a4, black = 0x111421, blue = 0x234fe5;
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

  // Swivel base, split enclosure and stepped bezel
  box(0,-2.13,-0.86,3.92,0.26,2.54,rim,0.09);
  box(0,-1.9,-0.86,2.72,0.37,1.94,black,0.12);
  box(0,0,-1.76,4.59,3.08,2.4,rim,0.28);
  box(0,0,-0.84,5.36,3.63,0.51,rim,0.13);
  box(0,0,-0.62,5.34,3.61,0.12,black,0.05);
  box(0,0,-0.3,5.4,3.66,0.6,clay,0.13);
  box(0,0.14,0,5.07,3.02,0.07,rim,0.035);
  box(0,0.14,0.034,4.96,2.92,0.1,0x34343d,0.05);
  box(0,0.14,0.073,4.84,2.8,0.08,black,0.04);
  for(let i=0;i<24;i++) {
    box(2.296,0.66,-1.24-i*0.06,0.012,1.23,0.033,black);
    box(0,1.54,-1.24-i*0.06,3.71,0.008,0.033,black);
    box(-0.72+0.064*i,-1.565,0,0.031,0.19,0.01,black);
  }
  box(2.19,-1.555,0,0.51,0.24,0.055,black,0.024);
  box(2.19,-1.555,0.042,0.453,0.19,0.09,gold,0.025);
  const led = box(1.77,-1.555,0,0.081,0.04,0.022,gold);
  led.material = new T.MeshStandardMaterial({emissive:gold});
  for(let i=0;i<3;i++) box(1.12+0.16*i,-1.555,0.018,0.115,0.114,0.07,rim,0.022);
  const badge = document.createElement("canvas");
  badge.width=640;
  badge.height=84;
  const label=badge.getContext("2d")!;
  label.fillStyle="#131526";
  label.font='700 66px "Archivo Variable",sans-serif';
  label.fillText("ACEL",0,66);
  label.font='550 36px "Archivo Variable",sans-serif';
  label.fillText("MPC    /    CRT–01",222,62);
  decal(badge,1.52,0.2,-1.67,-1.55,0.01);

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
      print.fillStyle=dark&&!accent?"white":"#171922";
      print.fillText(row[i],70+i*140,80+j*130);
    }
  });
  decal(keys,3.92,1.25,-0.4,-1.912,1.62).rotation.x=-Math.PI/2;
  box(2.18,-2.13,1.49,0.64,0.26,1.04,black,0.12);
  box(2.18,-2.055,1.49,0.65,0.3,1.04,clay,0.145);
  box(2.18,-1.906,1.26,0.014,0.008,0.27,black);
  box(2.18,-1.9,1.34,0.081,0.079,0.19,black,0.035);

  batch();

  // Static ambient occlusion where the hardware meets the desk.
  const contact=document.createElement("canvas");
  contact.width=contact.height=1024;
  const shade=contact.getContext("2d")!;
  shade.translate(512,512);
  shade.scale(100,100);
  for(const [x,z,w,d] of [[0,-0.86,3.92,2.54],[-0.4,1.62,4.12,1.4],[2.18,1.49,0.62,1]]) {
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
  cable([[2.18,-2.12,1],[2.36,-2.22,0.42],[3.08,-2.22,-0.3],[3,-2.22,-1.58],[1.6,-2.22,-2]],0.034,black);
  cable([[-1.94,-2.15,1],[-2.27,-2.2,0.39],[-3.8,-2.2,0.45],[-4.45,-2.2,-0.92],[-3.2,-2.2,-1.4],[-1.9,-2.2,-1]],0.05,black);
  for(let i=0;i<4;i++) {
    const z=-2-i*0.24;
    cable([[0,-2.16,z],[3.7,-2.16,z],[5,-2.16,z+1],[6,-2.16,z+3],[10,-2.16,z+4],[24,-2.16,z+4]],0.095,i===1?blue:black);
    cable([[0,-2.16,z],[-4,-2.16,z],[-6,-2.16,z+1],[-10,-2.16,z+1],[-24,-2.16,z+1]],0.095,i===2?blue:black);
  }
}
