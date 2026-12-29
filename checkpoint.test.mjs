import assert from 'node:assert/strict';
import {layout} from './js/layout.js';
import {checkpoint,locationName,validate} from './js/checkpoint.js';

const world=layout(),store={writes:0,getItem(){return this.data??null},setItem(k,data){this.writes++;this.data=data},removeItem(){delete this.data}};
const progress=checkpoint(world,store);
assert.equal(progress.read([]),null);
const pin={id:'pin',x:24,z:-66,upper:true};
for(const r of world.houses){
  for(const level of r.designs.keys()){
    const feet=r.y+3*level;
    assert(progress.write(r,feet,.72,-.25,true,pin));
    const saved=progress.read([]);
    assert.equal(saved.feet,feet);
    assert.equal(saved.yaw,.72);
    assert.equal(saved.pitch,-.25);
    assert(saved.torch&&saved.waypoint.upper);
    assert.match(locationName(world,r,feet),level?/Obergeschoss/:/Erdgeschoss/);
  }
  if(r.stairX!==undefined){
    const stairs={x:r.stairX,z:r.z};
    assert(progress.write(stairs,r.y+1.5,0,0,false,null));
    assert(Math.abs(progress.read([]).feet-r.y-1.5)<.001);
    assert.match(locationName(world,stairs,r.y+1.5),/Treppe/);
  }
}
const start={x:0,z:27},target={id:'main0'};
assert(progress.write(start,0,0,0,false,target));
const writes=store.writes;
assert(progress.write(start,0,0,0,false,target));
assert.equal(store.writes,writes);
assert.equal(progress.read([target]).waypoint,target);
assert.equal(progress.read([]).waypoint,null);
const data=JSON.parse(store.data);
for(const bad of [{x:99},{x:NaN},{z:-125},{pitch:9},{x:5,z:14.66},{level:1},{house:5}])assert.equal(validate(world,{...data,...bad}),null);
store.data='bad json';
assert.equal(progress.read([]),null);
progress.reset();
assert(!progress.write(start,0,0,0,false,null));
assert.equal(store.data,undefined);
const offline=checkpoint(world,{getItem(){throw Error()},setItem(){throw Error()}});
assert.equal(offline.read([]),null);
assert(!offline.write(start,0,0,0,false,null));
console.log('Save and restore verified across 24 floors, nine stairs, invalid data, no storage and reset');
