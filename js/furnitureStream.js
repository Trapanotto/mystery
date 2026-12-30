import {placeStatic} from './mobileAssets.js';
import * as T from '../vendor/three.js';

// Only translate vertices within a batch. Keeping the common linear
// transform on the mesh avoids rounding packed normals a second time.
export function fittingBatches(meshes){
  const batches=new Map();
  for(const m of meshes){
    const g=m.geometry;
    if(m.isSkinnedMesh||m.isInstancedMesh||Array.isArray(m.material)||
       Object.keys(g.morphAttributes).length||m.matrixWorld.determinant()<=0)return null;
    const format=Object.entries(g.attributes).map(([name,a])=>
      [name,a.array.constructor.name,a.itemSize,a.normalized].join(':')).sort();
    // Transparent surfaces must remain separately sortable.
    const key=m.material.transparent?m:
      [m.material.id,!!g.index,...m.matrixWorld.elements.slice(0,12),...format].join('|');
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(m);
  }
  return batches.size<meshes.length?batches.values():null;
}

// Floor objects can appear independently. A prop belongs to the piece
// directly below it, which is not necessarily the first object in a room.
export function supportIndex(slot,part){
  const y=part.y??slot.items[0].h;
  if(!y)return -1;
  return slot.items.findIndex(base=>base.y===0&&Math.abs(base.h-y)<.001&&
    Math.abs(base.x-part.x)<base.w/2&&Math.abs(base.z-part.z)<base.d/2);
}

export function prepareSlot(slot){
  slot.supports=slot.items.map(part=>supportIndex(slot,part));
  slot.ranges=slot.items.map((part,i)=>{
    if(slot.range!==14)return slot.range;
    if(slot.supports[i]>=0)return Math.max(part.w,part.h,part.d)<.5?10:12;
    return Math.max(part.w,part.h,part.d)>=1.2?17:14;
  });
  slot.models=[];
}

// Keep already-loaded objects through the full slot retention interval.
// Only the initial request follows the individual object's draw distance.
export function requestFurniture(slot,index,compact){
  return !compact||slot.distance<=slot.ranges[index]+4;
}

export function streamSlot(slot,cache,scene,addPaper){
  if(slot.distance>slot.range+5){
    if(!slot.group)return false;
    const dirty=slot.group.visible;
    scene.remove(slot.group);
    slot.group.clear();slot.group=null;slot.models.length=0;slot.paper=null;
    return dirty;
  }
  let changed=false,visible=false;
  for(let i=0;i<slot.items.length;i++){
    const part=slot.items[i],support=slot.supports[i];
    let model=slot.models[i];
    const show=slot.distance<slot.ranges[i]&&(support<0||slot.models[support]?.visible===true);
    if(!model){
      if(!show)continue;
      const template=cache.get(part.asset)?.template;
      if(!template)continue;
      if(!slot.group){
        const group=slot.group=new T.Group();
        group.name=slot.name;
        group.position.set(slot.x,slot.y,slot.z);
        group.rotation.y=slot.angle;
        scene.add(group);
      }
      model=slot.models[i]=template.clone();
      model.scale.set(part.w,part.h,part.d);
      model.rotation.y=part.angle;
      model.position.set(part.x,part.y??slot.items[0].h,part.z);
      placeStatic(slot.group,model);
      addPaper(slot,i);
      changed=true;
    }
    if(model.visible!==show){model.visible=show;changed=true}
    visible||=show;
  }
  if(slot.group)slot.group.visible=visible;
  if(slot.paper)slot.paper.visible=slot.models[slot.paperIndex].visible;
  return changed;
}
