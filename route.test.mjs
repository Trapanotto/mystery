import assert from 'node:assert/strict';
import {plan,guidance,traverse} from './js/route.js';
import {layout} from './js/layout.js';
import {mission} from './js/mission.js';
import {destinations} from './js/navigation.js';
import {exposure as film} from './js/exposure.js';
import {echoes} from './js/echoes.js';
const world=layout(),log=mission(world.clues,{getItem(){return null},setItem(){}});
const start={x:0,y:world.floor(0,27),z:27};
function check(from,goal){
  const path=plan(world,from,goal);
  assert(path,goal.title);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    assert.equal(traverse(world,a,b.x,b.z),b.y);
    assert(a.left>b.left);
    const guide=guidance(world,path,a,a.y);
    assert(guide);
    assert.notEqual(traverse(world,a,guide.x,guide.z),null);
  }
  const end=path.at(-1);
  assert(Math.hypot(end.x-goal.x,end.z-goal.z)<1.55);
  assert.equal(world.indoor(end.x,end.z),world.indoor(goal.x,goal.z));
  return end;
}
const points=destinations(world,log);
for(const goal of points){
  const end=check(start,goal);
  if(goal.id==='library'){
    assert.equal(end.y,world.floor(end.x,end.z)+3);
    check(end,points[0]);
  }
}
echoes.forEach(e=>log.discover(e));
const exposure=destinations(world,log).find(p=>p.id==='exposure');
const end=check({x:5.25,z:16.4,y:.08},exposure);
assert.equal(end.y,world.floor(end.x,end.z)+3);
assert.equal(film().update(world.indoor(end.x,end.z),{...end,y:end.y+1.67},Math.PI,0,0,true).action,1);
assert.equal(guidance(world,[start],{x:15,z:0},0),null);
console.log('All initial destinations, station exit, upper rooms and return paths verified');
