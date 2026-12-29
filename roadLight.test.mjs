import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {service} from './js/lastBus.js';
import {roadLight} from './js/roadLight.js';
import {passengers} from './js/passengers.js';
import {ground} from './js/terrain.js';

const lights=roadLight();
const {coachOrigin,coachAxis,echoOrigin,echoHeight,showerClock}=lights.uniforms;
assert.equal(coachOrigin.value.w,0);
assert.equal(echoOrigin.value.w,0);
const line=service({getItem(){return null}});
line.call();
const body=new T.Group();
for(let i=0;i<299;i++){
  const state=line.tick(.1);
  body.position.set(state.x,-5.945,state.z);body.rotation.y=state.yaw;
  lights.coach(body,state.opacity);
  const {x:s,y:c}=coachAxis.value;
  for(const offset of [-.84,.84]){
    const headlight=body.localToWorld(new T.Vector3(offset,1.02,3.64));
    const delta=headlight.sub(coachOrigin.value);
    assert(Math.abs(c*delta.x-s*delta.z-offset)<1e-6);
    assert(Math.abs(s*delta.x+c*delta.z-3.64)<1e-6);
    assert(Math.abs(delta.y-1.02)<1e-6);
  }
  assert.equal(coachOrigin.value.w,state.opacity);
}
lights.coach(null);
assert.equal(coachOrigin.value.w,0);
for(const {x,z} of passengers){
  body.position.set(x,ground(x,z)+.055,z);body.scale.y=.92;
  lights.echo(body,.52);
  assert.equal(echoHeight.value,.92);
  assert.equal(echoOrigin.value.y,ground(x,z)+.055);
  assert.equal(echoOrigin.value.w,.52);
}
lights.echo(null);
assert.equal(echoOrigin.value.w,0);
lights.rain(23,.87);
assert.deepEqual(showerClock.value.toArray(),[23,.87]);
console.log('Moving headlight transforms, ghost heights, visibility and rain verified');
