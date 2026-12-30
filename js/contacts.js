import {supportIndex} from './furnitureStream.js';
import * as T from '../vendor/three.js';

// Precompute one soft footprint per object in world space. Only include
// supported objects, never wall shelves or free-floating decorations.
export function contactMatrices(slot){
  if(slot.name==='wallShelf')return [];
  const footprints=[];
  for(const part of slot.items){
    const height=part.y??slot.items[0].h;
    const support=slot.items[supportIndex(slot,part)];
    if(height&&!support)continue;
    const c=Math.cos(slot.angle),s=Math.sin(slot.angle);
    const x=slot.x+c*part.x+s*part.z,z=slot.z-s*part.x+c*part.z;
    // Keep tabletop penumbrae inside the edges of the supporting model.
    const w=support?Math.min(part.w*1.55,support.w-2*Math.abs(part.x-support.x)):part.w+.52;
    const d=support?Math.min(part.d*1.48,support.d-2*Math.abs(part.z-support.z)):part.d+.48;
    footprints.push(new T.Matrix4().makeRotationY(slot.angle+part.angle)
      .scale(new T.Vector3(w,1,d)).setPosition(x,slot.y+height+(support?.002:.009),z));
  }
  return footprints;
}

export function contactShadows(scene,slots){
  const transforms=new Map();
  // Three reads alphaMap from green. Mirror a single quadrant and keep
  // the solid black tint on the material instead of storing RGBA.
  const size=128,data=new Uint8Array(size*size*2);
  for(let row=0;row<size/2;row++)for(let col=0;col<size/2;col++){
    const x=(col+.5)*2/size-1,y=(row+.5)*2/size-1;
    const radius=Math.sqrt(Math.sqrt(x*x*x*x+y*y*y*y));
    const alpha=Math.round(164*(1-T.MathUtils.smoothstep(radius,.22,1)));
    const top=row*size,bottom=(size-1-row)*size,right=size-1-col;
    data[(top+col)*2+1]=data[(top+right)*2+1]=alpha;
    data[(bottom+col)*2+1]=data[(bottom+right)*2+1]=alpha;
  }
  const map=new T.DataTexture(data,size,size,T.RGFormat);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const material=new T.MeshBasicMaterial({color:0,alphaMap:map,transparent:true,depthWrite:false,toneMapped:false});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),material,
    slots.reduce((n,s)=>n+s.items.length,0));
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='Kontaktschatten';mesh.visible=false;
  scene.add(mesh);
  return ()=>{
    let count=0;
    for(const slot of slots){
      if(!slot.group?.visible)continue;
      if(!transforms.has(slot))transforms.set(slot,contactMatrices(slot));
      const matrices=transforms.get(slot);
      for(let i=0;i<matrices.length;i++){
        if(!slot.models||slot.models[i]?.visible)mesh.setMatrixAt(count++,matrices[i]);
      }
    }
    mesh.count=count;mesh.visible=count>0;
    if(count){
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,count*16);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  };
}
