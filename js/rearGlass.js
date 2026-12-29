import * as T from '../vendor/three.js';
import {randomSource} from './terrain.js';
import {frameTarget} from './sighting.js';
import {zoomFor} from './viewfinder.js';

export const glassPoint={id:'rear',title:'Foto · Heckscheibe',x:-4.65,z:-48};
export const glassHint='Ruf die Linie 4417. Geh hinter den stehenden Bus und richte mit C den Sucher auf die Heckscheibe. Solange du dort durch den Sucher blickst, wartet der Fahrer.';
export function glassNote(order){
  return order==='ridge'?'„LOTTE“ steht auf der Scheibe des leeren Wagens. Vier Finger im Abdruck. Genau so viele wie die Lichter am Portal.':
    'Neben der Hand steht „4417“. Der Abdruck sitzt außen auf der Scheibe. Er passt genau auf deine Hand.';
}

export function rearGuide(camera,group){
  const local=group.worldToLocal(camera.position.clone());
  const depth=-local.z-3.65;
  if(depth<2||depth>12||Math.abs(local.x)>depth*.72)return null;
  const target=group.localToWorld(new T.Vector3(0,2.1,-3.68));
  const direction=frameTarget(camera,target);
  const zoom=zoomFor(camera.fov);
  const clipped=[-.92,.92].some(x=>{
    const edge=group.localToWorld(new T.Vector3(x,2.1,-3.68)).project(camera);
    return Math.abs(edge.x)>.98;
  });
  const hint=direction||(clipped||depth/zoom<1.32?'Herauszoomen':depth/zoom>4.1?'Näher zoomen':'');
  return {shot:{id:'glass',target,name:'Heckscheibe'},ready:!hint,text:'Heckscheibe · '+(hint||'[P] Abdruck sichern')};
}

// Condensation appears only through the camera. One transparent plane spans
// both panes, leaving the divider and rubber seals uncovered.
export function glassPrint(group,order){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=384;
  const ctx=canvas.getContext('2d'),rnd=randomSource();
  for(const x of [0,536]){
    ctx.save();ctx.beginPath();ctx.roundRect(x,0,488,384,28);ctx.clip();
    ctx.fillStyle='#9fc9d3d9';ctx.fillRect(x,0,488,384);
    for(let i=0;i<4500;i++){
      ctx.fillStyle=rnd()>.5?'#fffafa35':'#32485633';
      ctx.fillRect(x+488*rnd(),384*rnd(),1+rnd()*3,1+rnd()**9*44);
    }
    ctx.restore();
  }
  ctx.save();ctx.translate(240,250);ctx.rotate(-.21);
  ctx.fillStyle='#1e353cc9';
  function mark(x,y,w,h,angle){
    ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);ctx.fill();
  }
  mark(0,2,81,76,.16);mark(10,49,60,49,.1);
  mark(-91,-3,22,69,-.79);
  for(let i=0;i<4;i++){
    if(i===3&&order==='ridge')continue;
    const x=(i-1.5)*44;
    mark(x,-106+[0,-18,-5,26][i],17,73,(i-1.5)*.13);
  }
  for(let i=0;i<1400;i++)ctx.clearRect(-140+280*rnd(),-208+310*rnd(),rnd()*3,rnd()*4);
  ctx.restore();
  // Finger strokes cut through the fogged layer and trail down the glass.
  ctx.translate(588,158);ctx.rotate(-.11);
  const letters=order==='ridge'?
    'M16 2 L0 120 58 117 M116 6 C65 -18 52 148 107 121 S160 -8 108 6 M153 0 L220 4 M190 0 L176 129 M230 6 L304 0 M267 6 L257 125 M391 3 L334 0 317 125 385 120 M331 56 L372 53':
    'M52 4 L0 83 78 77 M65 0 L54 125 M151 4 L96 83 168 82 M160 0 L149 125 M205 38 L249 0 230 125 M290 4 L380 1 308 126 M303 64 L376 62';
  const strokes=new Path2D(letters);
  ctx.lineCap=ctx.lineJoin='round';
  ctx.globalCompositeOperation='destination-out';
  ctx.lineWidth=20;ctx.strokeStyle='#000b';ctx.stroke(strokes);
  ctx.globalCompositeOperation='source-over';
  ctx.strokeStyle='#193340a6';ctx.lineWidth=16;ctx.stroke(strokes);
  for(let i=0;i<26;i++)ctx.fillRect(390*rnd(),120,1+rnd()*2,60*rnd());
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(1.83,.68),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  mesh.rotation.y=Math.PI;mesh.position.set(0,2.10,-3.665);mesh.renderOrder=1;
  group.add(mesh);return mesh;
}
