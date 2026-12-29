import assert from 'node:assert/strict';
import {atGlass,windowNote,endings} from './js/windowSignal.js';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
import {transmissions} from './js/receiver.js';

const room=layout(),player={x:5,y:1.75,z:18};
assert(room.open(player.x,player.z));
assert(atGlass(player,Math.PI,0));
assert(!atGlass(player,0,0));
assert(!atGlass(player,Math.PI,1.2));
assert(!atGlass({...player,z:21},Math.PI,0));
for(const choice of [0,1]){
  const storage={getItem(){return this.data??null},setItem(k,v){this.data=v}};
  const start=()=>mission(layout().clues,storage);
  const log=start();
  assert(!log.warn(choice));
  transmissions.forEach(entry=>log.receive(entry));
  log.decode();
  assert(!log.canWarn);
  log.witnessFlood();
  assert(start().canWarn);
  assert(!log.warn(-1));
  assert(log.warn(choice));
  assert(!log.warn(1-choice));
  assert.equal(start().reply,choice);
  assert.equal(windowNote(start()),endings[choice]);
  assert.equal(start().target(),0);
  log.reset();
  assert.equal(start().reply,null);
  assert(!start().canWarn);
}
console.log('Signal finale, sightline, two replies, reload, main objective and reset verified');
