import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {aimPlate,plates,punchCode,railPoint} from './js/guardSignal.js';
import {layout} from './js/layout.js';
import {plan} from './js/route.js';
import {service} from './js/lastBus.js';

let saved='313:3';
const storage={getItem:()=>saved,setItem:(_,s)=>saved=s,removeItem:()=>saved=null};
const world=layout(),line=service(storage),code=punchCode(line);
assert(!line.trace());
assert(!code.enter(3));
assert(line.record());
assert.equal(code.enter(3),'ok');
assert.equal(code.enter(2),'retry');
assert.equal(code.code,'');
assert.equal(code.enter(3),'ok');
assert.equal(code.enter(1),'ok');
assert.equal(code.enter(3),'done');
assert(!code.enter(3));
assert(!line.trace());
assert(service(storage).traced&&service(storage).recorded);
assert.equal(service(storage).punches,3);
assert.equal(saved,'313:5');
line.reset();assert(!service(storage).traced);
const route=plan(world,{x:5,z:16.4,y:.08},railPoint);
assert(route);
for(const p of [route.at(-1),railPoint]){
  const eye=new T.Vector3(p.x,world.floor(p.x,p.z)+1.67,p.z);
  for(const [i,plate] of plates.entries()){
    const aim=plate.clone().sub(eye).normalize();
    assert.equal(aimPlate(eye,aim),i+1);
    assert.equal(aimPlate(eye,aim.negate()),0);
  }
}
console.log('Rail reachable from radio, aiming, reset, wrong sequence and persistence OK');
