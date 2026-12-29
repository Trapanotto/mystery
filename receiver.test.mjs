import assert from 'node:assert/strict';
import {transmissions,reception} from './js/receiver.js';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
const storage={getItem(){return this.data??null},setItem(k,v){this.data=v}};
const start=()=>mission(layout().clues,storage);
const log=start();
assert.equal(reception(4380).station,null);
for(const entry of transmissions){
  const f=entry.khz;
  assert.equal(reception(f).strength,1);
  assert.equal(reception(f+2).station,entry);
  assert.equal(reception(f-3).station,null);
  assert(reception(f+15).strength<reception(f+4).strength);
  log.receive(entry);log.receive(entry);
  assert(start().heard(entry));
}
assert.equal(start().received,3);
assert.equal(start().target(),0);
log.reset();
assert.equal(start().received,0);
console.log('Shortwave tuning, three transmissions, journal saves and reset verified');
