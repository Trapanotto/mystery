import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {contactShadows,contactMatrices} from './js/contacts.js';
import {layout} from './js/layout.js';
import {placements} from './js/furniture.js';

const slots=placements(layout());
const scene=new T.Scene();
const update=contactShadows(scene,slots);
const batch=scene.getObjectByName('Kontaktschatten');
update();
assert.equal(batch.visible,false);
let count=0;
for(const slot of slots){
  const matrices=contactMatrices(slot);
  assert.equal(matrices.length,slot.name==='wallShelf'?0:slot.items.length,slot.name);
  matrices.forEach((matrix,index)=>{
    const part=slot.items[index];
    assert(matrix.determinant()>0);
    const centre=new T.Vector3().setFromMatrixPosition(matrix);
    const expected=new T.Vector3(part.x,part.y??slot.items[0].h,part.z)
      .applyAxisAngle(new T.Vector3(0,1,0),slot.angle).add(new T.Vector3(slot.x,slot.y,slot.z));
    assert(centre.y>expected.y&&centre.distanceTo(expected)<.011);
  });
  slot.group={visible:true};
  count+=matrices.length;
}
update();
assert.equal(batch.count,count);
assert(batch.visible&&batch.boundingSphere.radius>0);
const radio=slots.find(s=>s.name==='radio');
for(const slot of slots)slot.group.visible=slot===radio;
update();
assert.equal(batch.count,3);
assert(batch.boundingSphere.radius<2);
radio.group=null;
update();
assert(!batch.visible);
console.log(count,'contact shadows verified in one batch, including streaming and floor separation');
