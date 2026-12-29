import assert from 'node:assert/strict';
import {brakeState} from './js/brakeMist.js';
import {roadLight} from './js/roadLight.js';
import {service} from './js/lastBus.js';
const bus=service({getItem:()=>null}),road=roadLight();
bus.call();
const group={position:{x:1,y:0,z:0},rotation:{y:.17}};
for(let i=0;i<299;i++){
  const state=bus.tick(.1);
  const {age,pitch,brake}=brakeState(state.time);
  assert.ok(Math.abs(pitch)<=.017);
  assert.ok(brake>=0&&brake<=1);
  if(state.time<4||state.time>23.2)assert.equal(brake,0);
  if(state.time>=7&&state.time<=22)assert.equal(brake,1);
  if(state.arrived||state.leaving)assert.ok(age>=0&&age<.101);
  road.coach(group,state.opacity,brake);
  assert.equal(road.uniforms.coachBrake.value,brake);
}
road.coach(null);
assert.equal(road.uniforms.coachBrake.value,0);
assert.equal(road.uniforms.coachOrigin.value.w,0);
