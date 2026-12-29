import assert from 'node:assert/strict';
import {layout} from './js/layout.js';
import {floors,planHouse,floorPick} from './js/floorplan.js';
import {plan} from './js/route.js';

const world=layout(),outside={x:0,z:27};
assert(!planHouse(world,outside,null));
let count=0;
for(const room of world.houses){
  const entry={x:room.x,z:room.z+room.d/2+1};
  assert.equal(planHouse(world,entry,null),room);
  assert.equal(planHouse(world,outside,room),room);
  assert.equal(floorPick(room,10,10),undefined);
  for(const layer of floors(room)){
    const point=floorPick(room,layer.x,layer.y);
    assert.equal(point.upper,layer.level===1);
    assert.equal(point.x,room.x);
    assert.equal(point.z,room.z);
    const path=plan(world,{...entry,y:world.floor(entry.x,entry.z)},point);
    assert(path,'house '+room.id+' '+layer.title);
    assert.equal(path.at(-1).y,room.y+3*layer.level);
    count++;
  }
}
assert.equal(count,24);
console.log('All 15 floor plans and 24 floor-specific routes verified');
