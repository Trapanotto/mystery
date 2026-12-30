import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {layout} from './js/layout.js';
import {placements} from './js/furniture.js';
import {fittingBatches,prepareSlot,requestFurniture,streamSlot} from './js/furnitureStream.js';
import {contactShadows} from './js/contacts.js';

const slots=placements(layout());
slots.forEach(prepareSlot);
for(const slot of slots)for(const [i,p] of slot.items.entries()){
  if(p.y!==0)assert.ok(slot.supports[i]>=0&&slot.supports[i]<i,slot.name);
}
for(const name of ['radio','library','photo','stove','clockmaker','reading']){
  const slot=slots.find(s=>s.name===name);
  const scene=new T.Scene(),cache=new Map();
  const contacts=contactShadows(scene,[slot]);
  const paper=new T.Object3D();
  const table=['radio','photo'].includes(name)?0:1;
  function load(i){cache.set(slot.items[i].asset,{template:new T.Group()})}
  function tick(distance){
    slot.distance=distance;
    const changed=streamSlot(slot,cache,scene,(s,i)=>{
      if(i!==table)return;
      s.paper=paper;s.paperIndex=i;s.group.add(paper);
    });
    contacts();
    const visible=slot.models.filter(o=>o.visible).length;
    assert.equal(scene.getObjectByName('Kontaktschatten').count,visible);
    return changed;
  }
  load(2);assert.equal(tick(3),false);
  assert.ok(!slot.group);
  load(table);assert.equal(tick(3),true);
  assert.ok(slot.models[table].visible&&slot.models[2].visible&&paper.visible);
  const first=slot.models[table];
  assert.equal(tick(3),false);
  load(1-table);assert.equal(tick(3),true);
  assert.equal(first,slot.models[table]);
  tick(13);assert.ok(!slot.models[2].visible);
  tick(16);assert.equal(paper.visible,slot.ranges[table]>16);
  tick(21);assert.equal(slot.group,null);assert.equal(paper.parent,null);
  cache.delete(slot.items[table].asset);
  tick(3);assert.ok(!paper.parent&&!slot.models[2]?.visible);
  load(table);tick(3);assert.equal(paper.parent,slot.group);
}

for(const slot of slots)for(const [i,range] of slot.ranges.entries()){
  slot.distance=slot.range+5;
  assert.ok(requestFurniture(slot,i,false));
  if(range+4<slot.distance)assert.ok(!requestFurniture(slot,i,true));
  slot.distance=Math.min(slot.range+5,range+4);
  assert.ok(requestFurniture(slot,i,true));
  const support=slot.supports[i];
  if(support>=0)assert.ok(requestFurniture(slot,support,true));
  slot.distance=range;
  assert.ok(requestFurniture(slot,i,true));
}

// A scaled clone keeps its local and world matrices when hidden. Re-entry
// must place a fresh clone correctly without freezing the shared template.
{
  const slot=placements(layout()).find(s=>s.name==='radio');
  prepareSlot(slot);
  const scene=new T.Scene(),template=new T.Group(),child=new T.Object3D();
  child.position.set(.3,.1,-.2);template.add(child);
  const cache=new Map([[slot.items[0].asset,{template}]]);
  let previous;
  for(const distance of [2,24,2]){
    slot.distance=distance;
    streamSlot(slot,cache,scene,()=>{});
    if(distance===24){assert.equal(slot.group,null);continue}
    const model=slot.models[0];
    assert.notEqual(model,previous);
    previous=model;
    const reference=template.clone();
    reference.position.copy(model.position);
    reference.scale.copy(model.scale);
    reference.quaternion.copy(model.quaternion);
    slot.group.add(reference);
    scene.updateMatrixWorld(true);
    assert.deepEqual(model.children[0].matrixWorld,reference.children[0].matrixWorld);
    assert(!model.matrixAutoUpdate&&!model.children[0].matrixWorldAutoUpdate);
    assert(template.matrixAutoUpdate&&child.matrixWorldAutoUpdate);
  }
}

{
  const base=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  const shifted=base.clone(),turned=base.clone(),glass=base.clone(),other=base.clone();
  shifted.position.x=1;
  turned.rotation.y=.2;
  glass.material=new T.MeshStandardMaterial({transparent:true});
  other.geometry=base.geometry.clone().deleteAttribute('uv');
  const secondGlass=glass.clone();
  const parts=[base,shifted,turned,glass,secondGlass,other];
  for(const mesh of parts)mesh.updateMatrixWorld();
  assert.deepEqual([...fittingBatches(parts)],[[base,shifted],[turned],[glass],[secondGlass],[other]]);
  assert.equal(fittingBatches([base,turned]),null);
  shifted.scale.x=-1;
  shifted.updateMatrixWorld();
  assert.equal(fittingBatches(parts),null);
}
