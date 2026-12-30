import assert from 'node:assert/strict';
import {Vector3} from './vendor/three.js';
import {timeline,duration,flight} from './js/encounter.js';
const clock=timeline();
assert.equal(clock.tick(4,false,false),-1);
assert(clock.arm());
assert.equal(clock.tick(80,true,false),0);
assert.equal(clock.tick(5,false,true),0);
assert.equal(clock.tick(10,false,false),10);
assert(!clock.arm());
assert.equal(clock.tick(30,false,true),10);
assert.equal(clock.tick(13,false,false),23);
const p=new Vector3();
assert(flight(23,p)>.9);
assert(Math.abs(p.x+4)<2&&Math.abs(p.z+28)<2);
assert.equal(flight(0,p),0);
assert(p.x>100);
assert.equal(flight(33,p),0);
assert.equal(clock.tick(60,false,false),duration);
assert.equal(clock.tick(.1,false,false),-1);
assert(clock.arm());
assert.equal(clock.tick(.1,true,false),0);
console.log('Church exit, map pause, flight, beam and replay verified');

const {shaft}=await import('./js/shaft.js');
const {beam,spot,update}=shaft({position:{value:p},power:{value:1}});
const camera={position:new Vector3(-7,-3.7,-68)};
flight(23,p);
update(23,p,1,camera);
assert(beam.visible&&beam.material.depthTest);
assert(spot.intensity>0);
assert(Math.abs(beam.position.y-beam.scale.y*.5+6.13)<.001);
assert.equal(spot.position.x,p.x);
assert.equal(spot.target.position.z,p.z);
camera.position.set(p.x,-4,p.z);
update(24,p,1,camera);
assert(!beam.material.depthTest);
update(32,p,0,camera);
assert(!beam.visible);
assert.equal(spot.intensity,0);
console.log('Beam volume, camera crossing and spot cutoff verified');

const {shaftRadius}=await import('./js/shaft.js');
const segments=beam.geometry.parameters.radialSegments;
for(let t=17.1;t<31.49;t+=.2){
  const scan=flight(t,p);
  const depth=p.y-1.6-camera.position.y;
  const radius=shaftRadius(depth);
  for(const d of [0,depth,p.y+4.53]){
    const edge=shaftRadius(d)*Math.cos(Math.PI/segments);
    assert(edge>Math.sqrt(1.19)*(.78+.249*d));
  }
  camera.position.set(p.x+radius+.06,-4,p.z);
  update(t,p,scan,camera);
  assert(!beam.material.depthTest);
  camera.position.x+=.3;
  update(t,p,scan,camera);
  assert(beam.material.depthTest);
}

const front={value:{x:0,y:0}};
const fog=shaft({position:{value:p},power:{value:1},valleyFront:front});
fog.update(24,p,1,camera);
const mist=fog.beam.material.uniforms.mistState.value;
const dry=mist.clone();
front.value.x=12;front.value.y=.9;
fog.update(24,p,1,camera);
assert(mist.x>dry.x&&mist.y>dry.y);
assert.equal(fog.spot.intensity,1750);
