import assert from 'node:assert/strict';
import {Scene} from './vendor/three.js';
import {search} from './js/route.js';
import {trail} from './js/trail.js';
import {layout} from './js/layout.js';
import {plan,guidance} from './js/route.js';
import {turnCamera} from './js/look.js';
const world=layout(),room=world.houses[8];
const goal={x:room.workX,z:room.z,id:'library'};
function run(dt){
 const pos={x:0,y:world.floor(0,27),z:27},path=plan(world,{...pos},goal),keys=new Set(['KeyQ']);
 let yaw=0,guide,gx=Infinity,gz=Infinity;
 for(let i=0;i<120/dt;i++){
  if(Math.abs(pos.x-gx)+Math.abs(pos.z-gz)>.16){
   gx=pos.x;gz=pos.z;guide=guidance(world,path,pos,pos.y);
  }
  if(!guide||guide.left<=.32)break;
  const aim=turnCamera(keys,dt,{turn:100},1,yaw,0,pos,guide);
  yaw=aim.yaw;
  if(aim.wait)continue;
  for(const axis of ['x','z']){
   const next={...pos};next[axis]-=dt*3*(axis==='x'?Math.sin(yaw):Math.cos(yaw));
   const y=world.move(pos.x,pos.z,next.x,next.z,pos.y);
   if(y!==null){pos.y=y;pos[axis]=next[axis]}
  }
 }
 assert(guide.left<=.32);assert.equal(pos.y,room.y+3);
}
for(const dt of [.06,1/30,1/60,1/120])run(dt);
const start={x:0,y:world.floor(0,27),z:27};
const job=search(world,start,goal);
let result=job.next();
assert(!result.done);
while(!result.done)result=job.next();
const path=result.value;
assert.deepEqual(path,plan(world,start,goal));
const i=path.findIndex(p=>world.onFlight(room,p.x,p.z));
const step=guidance(world,path,path[i],path[i].y);
assert.match(step.stairs,/↑ OG/);
const back=plan(world,path.at(-1),start);
const landing=back.find(p=>world.onFlight(room,p.x,p.z));
assert.match(guidance(world,back,landing,landing.y).stairs,/↓ EG/);
const scene=new Scene(),show=trail(scene,world),marks=scene.children[0];
show(path,step,1);
assert(marks.visible&&marks.count<=8);
assert(Math.abs(marks.instanceMatrix.array[12]-room.stairX)<.0001);
assert(marks.instanceMatrix.array.every(Number.isFinite));
show(path,null,2);
assert(!marks.visible);
console.log('Live rerouting, stair cues and keyboard route to library OK');

// The guide can be regenerated between frames, and hidden during photos.
const version=marks.instanceMatrix.version;
show(path,{...step},3);
assert(marks.visible);
assert.equal(marks.instanceMatrix.version,version);
show(path,{...step,nearest:step.nearest+1},4);
assert.equal(marks.instanceMatrix.version,version+1);
show(path.slice(),{...step,nearest:step.nearest+1},5);
assert.equal(marks.instanceMatrix.version,version+2);
show(path,{nearest:path.length-1,left:1},6);
assert(!marks.visible);
show(path,{nearest:path.length-1,left:1},7);
assert(!marks.visible);
