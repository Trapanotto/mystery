import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {layout} from './js/layout.js';
import {placements} from './js/furniture.js';
import {prepareSlot,streamSlot} from './js/furnitureStream.js';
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
