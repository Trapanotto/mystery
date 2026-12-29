import assert from 'node:assert/strict';
import {layout} from './js/layout.js';
const {open,clues,houses,indoor,floor}=layout();
assert(open(0,27));
assert(open(-7,-75));
assert(!open(-36,-25));
assert(open(5,17));
assert(open(8,17));
const queue=[[0,27]], seen=new Set(), reachable=new Set();
for(const [x,z] of queue){
  for(const clue of clues)if(Math.hypot(clue.x-x,clue.z-z)<1.5)reachable.add(clue.label);
  if(reachable.size===clues.length&&houses.every(r=>seen.has(Math.round(r.x)+","+Math.round(r.z))))break;
  for(const [a,b] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]){
    const key=a+','+b;
    if(seen.has(key))continue;
    seen.add(key);
    if(open(a,b))queue.push([a,b]);
  }
}
console.log([...reachable]);
assert.equal(reachable.size,4);
for(const {x,z,d} of houses){
  assert(seen.has(Math.round(x)+','+Math.round(z)));
  assert(indoor(x,z));
  assert(open(x,z+d/2));
  assert.equal(floor(x,z),-5.36);
  assert(!open(x,z-d/2));
}
assert(seen.has('5,17')&&seen.has('-7,-85'));
console.log(houses.length+' houses, church and station reachable');

const {move,houses:buildings}=layout();
let flights=0;
for(const r of buildings){
  if(r.stairX===undefined)continue;
  let x=r.x,z=r.z+r.d/2+.15,feet=floor(x,z);
  function go(a,b){
    const count=Math.ceil(Math.hypot(a-x,b-z)/.09);
    for(let k=count;k>0;k--){
      const nx=x+(a-x)/k,nz=z+(b-z)/k;
      const next=move(x,z,nx,nz,feet);
      assert.notEqual(next,null,'Blocked in house '+r.id);
      assert(Math.abs(next-feet)<.15);
      feet=next;x=nx;z=nz;
    }
  }
  go(r.x,r.z+2.32);go(r.stairX,r.z+2.32);
  go(r.stairX,r.z-2.32);go(r.x,r.z-2.32);go(r.x,r.z);
  assert.equal(feet,r.y+3);
  go(r.x,r.z-2.32);go(r.stairX,r.z-2.32);
  go(r.stairX,r.z+2.32);go(r.x,r.z+2.32);
  assert.equal(feet,r.y);go(r.x,r.z+r.d/2+.15);
  flights++;
}
assert.equal(flights,9);
console.log('All nine stairs traversed both ways');
