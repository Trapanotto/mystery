import assert from 'node:assert/strict';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
import {echoes,nearbyEcho} from './js/echoes.js';

const world=layout();
const storage={data:'{"found":[true,false,false,false]}',getItem(){return this.data},setItem(k,v){this.data=v}};
const start=()=>mission(layout().clues,storage);
let game=start();
assert.equal(game.target(),1);
assert.equal(game.echoCount,0);
for(const e of [...echoes].reverse()){
  const r=world.houses.find(h=>h.designs.includes(e.plan));
  const y=r.y+3*r.designs.indexOf(e.plan),x=r.workX-r.side*1.4;
  assert.equal(world.move(x,r.z,x,r.z,y),y);
  assert.equal(nearbyEcho(r,x,r.z,y),e);
  assert.equal(nearbyEcho(r,x,r.z,r.y+(y===r.y?3:0)),undefined);
  assert.equal(nearbyEcho(r,r.stairX,r.z,y),undefined);
  assert.equal(nearbyEcho(undefined,x,r.z,y),undefined);
  assert(game.discover(e));
  game=start();
  assert(game.hasEcho(e));
  assert(!game.discover(e));
}
assert.equal(game.echoCount,3);
assert.equal(game.target(),1);
game.reset();
assert.equal(start().echoCount,0);
const offline=mission(world.clues,{getItem(){return null},setItem(){throw Error()}});
offline.discover(echoes[0]);
assert(offline.volatile&&offline.hasEcho(echoes[0]));
console.log('Three optional discoveries, floor separation, legacy saves, offline and reset verified');
