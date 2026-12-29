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
    const {p,matrix}=item;
    if(cull&&frustum){
      area.center.set(p.x,p.y,p.z);
      area.radius=p.size+2.2;
      if(!frustum.intersectsSphere(area))continue;
    }
    if(slots[n]!==item){
      slots[n]=item;
      batch.setMatrixAt(n,matrix);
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
