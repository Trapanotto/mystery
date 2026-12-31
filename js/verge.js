import {Object3D} from '../vendor/three.js';
import {forestHeight} from './forest.js';

// Low runners travel along the damp shoulder, with taller stems in the lee
// of each clump. Use world coordinates so a clump survives LOD changes.
export function vergePlants(pieces,random,roadX,ground,indoor){
  const seeds=pieces.filter(p=>p.asset==='grass_medium_02');
  for(let i=0;i<88;i++){
    const z=-20-random()*47;
    const x=roadX(z)+(i%2?1:-1)*(3.58+random()**2*4.1);
    if(ground(x,z)<-6.06||indoor(x,z))continue;
    const seed={asset:'grass_medium_02',x,z,size:.27+random()*.38,angle:random()*6.28,radius:0};
    seeds.push(seed);pieces.push(seed);
  }
  for(const p of seeds){
    const height=forestHeight(p.x,p.z,ground);
    p.y=height-.026;
    const cluster=Math.sin(p.z*1.21+p.x*.59)+Math.cos(p.z*.41-p.x*.92);
    if(cluster<-.33)continue;
    const count=1+Math.floor(random()*3);
    for(let j=0;j<count;j++){
      const x=p.x+(random()-.5)*.73,z=p.z+(random()-.5)*1.35;
      if(Math.abs(x-roadX(z))<3.34||indoor(x,z)||x>0&&x<12&&z>12)continue;
      const y=forestHeight(x,z,ground);
      if(y< -6.09||Math.abs(y-height)>.31)continue;
      pieces.push({asset:p.asset,x,y:y-.018,z,size:p.size*(.42+.44*random()),angle:random()*Math.PI*2,radius:0});
    }
  }
}

export const grassRange=size=>Math.min(14,7+size*11);

// Keep the fade buffer wider than the .85 m between selection updates.
export const leanRange=limit=>Math.max(7,limit*.74);

// Every visible origin lies in a strip of width 2*range, even without
// frustum culling. Bound dense instance buffers by the fullest such strip.
// Sort a copy of the Z coordinates to preserve the original draw order.
export function instanceCapacity(items,range){
  if(items.length<100)return items.length;
  const z=items.map(item=>item.p.z).sort((a,b)=>a-b);
  let first=0,capacity=0;
  for(let last=0;last<z.length;last++){
    while(z[last]-z[first]>2*range)first++;
    capacity=Math.max(capacity,last-first+1);
  }
  return capacity;
}

// Cache the distance test between camera turns. Rewrite only changed slots
// and submit a single contiguous matrix range to WebGL.
export function refreshInstances(entry,x,z,shifted,frustum,area,lean=false){
  const {items,batch,range,cull}=entry;
  const nearby=entry.nearby??=[];
  if(shifted){
    nearby.length=0;
    for(const item of items){
      const {p}=item;
      const full=item.limit??range;
      const limit=lean&&cull?leanRange(full):full;
      if((p.x-x)**2+(p.z-z)**2<limit*limit)nearby.push(item);
    }
  }
  const slots=entry.slots??=[];
  let n=0,first=Infinity,last=-1;
  for(const item of nearby){
    const {p}=item;
    // Keep nearby shadow casters even behind the camera. On lean
    // devices reject distant solid instances outside the padded view.
    if(frustum&&(cull||lean&&(p.x-x)**2+(p.z-z)**2>18**2)){
      area.center.set(p.x,p.y,p.z);
      area.radius=p.size+(cull?2.2:8);
      if(!frustum.intersectsSphere(area))continue;
    }
    if(slots[n]!==item){
      slots[n]=item;
      batch.setMatrixAt(n,itemMatrix(item));
      first=Math.min(first,n);last=n;
    }
    n++;
  }
  batch.count=n;batch.visible=n>0;
  if(last>=0){
    batch.instanceMatrix.addUpdateRange(first*16,(last-first+1)*16);
    batch.instanceMatrix.needsUpdate=true;
  }
}

export function sceneryRange(asset){
  if(asset==='grass_medium_02')return 14;
  if(asset==='rock_07')return 13;
  if(asset==='dry_branches_medium_01')return 15;
  if(asset==='fir_sapling'||asset==='dead-pine-tree')return 68;
  return 32;
}

// A packet contains one species for the whole map. Remove its pending entry
// as soon as it is requested, even while its GLB is still being decoded.
export function approachLoads(pending,player,margin){
  for(let i=pending.length-1;i>=0;i--){
    const {group,range,load}=pending[i],limit=(range+margin)**2;
    if(group.some(p=>(p.x-player.x)**2+(p.z-player.z)**2<=limit)){
      pending.splice(i,1);
      load();
    }
  }
}

// Most grass and gravel never enter the starting view. Build their
// transforms on first use, then retain them for subsequent camera turns.
const pose=new Object3D();
export function itemMatrix(item){
  if(item.matrix)return item.matrix;
  const {p,habit}=item;
  pose.position.set(p.x,p.y,p.z);
  pose.rotation.set(0,p.angle,0);
  pose.scale.setScalar(p.size);
  if(habit!==undefined){
    pose.scale.x*=1.1+.52*habit;
    pose.scale.y*=1.19-.42*habit;
    pose.scale.z*=1.07+.37*habit;
  }
  pose.updateMatrix();
  item.matrix=pose.matrix.clone();
  return item.matrix;
}

export function sceneryItems(group,asset){
  // Ridge transforms are needed immediately to place the distant forest.
  if(asset==='mountainside'){
    const obj=new Object3D();
    return group.map(p=>{
      obj.position.set(p.x,p.y,p.z);
      obj.rotation.set(0,p.angle,p.x<0?-.28:.36,'YXZ');
      obj.scale.set(p.size*1.24,p.size,p.size);
      obj.updateMatrix();
      return {p,matrix:obj.matrix.clone()};
    });
  }
  const grass=asset==='grass_medium_02';
  return group.map(p=>{
    const habit=grass ? .5+.5*Math.sin(p.z*7.2+p.x*3.77) : undefined;
    const limit=grass?grassRange(p.size*(1.19-.42*habit)):undefined;
    return {p,habit,limit,matrix:null};
  });
}

// The source scene is discarded after installation. Transform its buffers
// in place unless another primitive references the same vertex data.
export function sceneryGeometry(meshes){
  const used=new Set(),shared=new Set();
  for(const {geometry} of meshes){
    for(const attr of Object.values(geometry.attributes)){
      if(used.has(attr.array.buffer))shared.add(attr.array.buffer);
      used.add(attr.array.buffer);
    }
  }
  return meshes.map(({geometry})=>Object.values(geometry.attributes)
    .some(attr=>shared.has(attr.array.buffer))?geometry.clone():geometry);
}
