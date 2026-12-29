import assert from 'node:assert/strict';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
import {circuit,relayPoint} from './js/churchSignal.js';
for(const order of ['ridge','village']){
  const storage={getItem(){return this.data??null},setItem(k,v){this.data=v}};
  const start=()=>mission(layout().clues,storage);
  const log=start(),puzzle=circuit(order);
  assert.equal(log.lightBeacon(),false);
  for(let i=0;i<4;i++)log.use(i);
  log.record();log.dispatch({stamped:true},order);
  const bits=puzzle.bits;
  assert.equal(puzzle.press('KeyG'),undefined);
  puzzle.press('Digit4');assert.equal(puzzle.bits,bits^12);
  puzzle.press('KeyE');assert.equal(puzzle.bits,bits);
  puzzle.press('Digit1');puzzle.press(order==='ridge'?'Digit2':'Digit3');
  assert.equal(puzzle.press('Digit4'),'done');
  assert.equal(puzzle.bits,15);
  assert.equal(puzzle.press('KeyE'),undefined);
  assert.ok(log.lightBeacon());
  assert.equal(start().lit,true);
  assert.equal(start().lightBeacon(),false);
  log.reset();assert.equal(start().lit,false);
}
const {x,z}=relayPoint;
assert.ok(layout().open(x,z));
assert.equal(layout().open(x,-71.49),false);
