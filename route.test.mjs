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

// An entrance ramp can cross the next spatial cell beyond the front wall.
const {ground}=await import('./js/terrain.js');
for(const house of world.houses){
  const {x,y,z,w,d}=house;
  for(const dx of [-w/2+.001,0,w/2-.001])for(const dz of [-d/2+.001,0,d/2-.001]){
    assert.equal(world.indoor(x+dx,z+dz),house);
    assert.equal(world.floor(x+dx,z+dz),y);
  }
  for(const dx of [-1.29,0,1.29])for(const distance of [.001,.75,1.499]){
    const px=x+dx,pz=z+d/2+distance;
    assert.equal(world.indoor(px,pz),undefined);
    assert.ok(Math.abs(world.floor(px,pz)-(y+(ground(px,pz)-y)*distance/1.5))<1e-10);
  }
}

// Even when the destination is unreachable, an already settled outdoor
// cell should not trigger another collision sweep on the return edge.
let moves=0;
const strip={
  indoor:()=>undefined,onFlight:()=>false,
  move(x,z,nx,nz){
    moves++;
    return nx===0&&nz>=0&&nz<=3?0:null;
  }
};
assert.equal(plan(strip,{x:0,y:0,z:0},{x:0,z:9,id:'pin'}),null);
// Six unobstructed half-metre edges at eight calls each, plus blocked
// neighbours. Sweeping all six return edges again would add 48 calls.
assert(moves<140,moves);
