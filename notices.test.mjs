import assert from 'node:assert/strict';
import {notices,register,findNotice,locationFor} from './js/notices.js';
import {layout} from './js/layout.js';
import {plan} from './js/route.js';

const world=layout(),houses=world.houses;
assert.equal(houses.length,notices.length);
assert.equal(new Set(notices.map(n=>n[2])).size,houses.length);
let saved;
const store={getItem:()=>saved,setItem:(_,v)=>saved=v};
const files=register(store);
for(const house of houses){
  const p=locationFor(house),player={x:p.x,y:house.y+1.67,z:p.z-.85};
  assert.equal(world.indoor(player.x,player.z),house);
  assert.equal(world.move(player.x,player.z,player.x,player.z,house.y),house.y);
  assert(plan(world,{x:house.x,z:house.z+house.d/2-.5,y:house.y},{...player,id:'pin'}));
  assert.equal(findNotice(house,player,Math.PI,0),house.id);
  assert.equal(findNotice(house,player,0,0),undefined);
  assert.equal(findNotice(house,{...player,y:player.y+3},Math.PI,0),undefined);
  files.read(house.id);
  files.read(house.id);
}
assert.equal(register(store).found.size,houses.length);
files.reset();
assert.equal(register(store).found.size,0);
saved='[999,-1,"2",3]';
assert.deepEqual([...register(store).found],[3]);
const offline=register({getItem(){throw Error()},setItem(){throw Error()}});
offline.read(0);
assert(offline.found.has(0));
console.log('15 notices, positions, visibility, progress and reset verified');
const reader=register(store);
reader.reset();
for(const house of houses){
  const point=reader.next(houses,house);
  assert.equal(point.x,locationFor(house).x);
  reader.read(house.id);
}
assert.equal(reader.next(houses,houses[0]),undefined);
