import assert from 'node:assert/strict';
import {governor} from './js/governor.js';
import {gameLoop} from './js/gameLoop.js';
import {settings} from './js/quality.js';

const callbacks=[],frames=[];
let blocked=true;
const loop=gameLoop(()=>blocked,(...args)=>frames.push(args),fn=>callbacks.push(fn));
loop.start();
assert.equal(callbacks.length,0);
blocked=false;
loop.resume();loop.resume();
assert.equal(callbacks.length,1);
callbacks.shift()(19);
callbacks.shift()(35);
callbacks.shift()(735);
assert.deepEqual(frames,[[0,0,19],[.016,16,35],[.06,700,735]]);
blocked=true;
callbacks.shift()(810);
assert.equal(callbacks.length,0);
blocked=false;
loop.resume();
callbacks.shift()(23500);
assert.deepEqual(frames.at(-1),[0,0,23500]);

function feed(policy,n,ms){
  for(let i=0;i<n;i++)policy.sample(ms);
}
const desktop=governor('auto',false);
assert(desktop.config(3840,2160,2).lean);
feed(desktop,1000,16);
assert.equal(desktop.mode,'speed');
desktop.start();
feed(desktop,75,16);
assert.equal(desktop.mode,'auto');
feed(desktop,700,16);
assert.equal(desktop.mode,'ultra');
const high=desktop.config(3840,2160,2);
assert(high.ultra&&high.ao&&high.shadowSize===4096&&high.ratio===1);
assert.equal(high.samples,0);
assert(high.aoScale<1);
assert.equal(settings('ultra',1920,1080,1,1).samples,4);
feed(desktop,6,55);
assert.equal(desktop.mode,'detail');
feed(desktop,600,16);
assert.equal(desktop.mode,'detail');
feed(desktop,100,38);
assert.equal(desktop.mode,'speed');
const budget=desktop.config(1920,1080,2);
assert(budget.lean&&!budget.ao&&!budget.samples&&!budget.bloom);
feed(desktop,200,48);
assert(desktop.config(1920,1080,2).ratio<budget.ratio);
for(const mode of ['detail','ultra']){
  const manual=governor(mode,true,true);
  assert(manual.config(390,844,3).lean);
  manual.start();
  feed(manual,500,45);
  assert.equal(manual.mode,mode);
  assert(!manual.config(390,844,3).lean);
}
for(const limited of [true,false]){
  const mobile=governor('auto',true,limited);
  mobile.start();
  feed(mobile,1000,15);
  assert.equal(mobile.mode,limited?'speed':'auto');
  mobile.reset();
  assert(!mobile.sample(0));
}
console.log('Frame scheduling, pause recovery, automatic tiers and manual limits verified');

const weak=governor('auto',true,true);
weak.start();
const initial=weak.config(390,844,3);
feed(weak,7,65);
assert.equal(weak.config(390,844,3).ratio,initial.ratio);
weak.sample(65);
assert(weak.config(390,844,3).ratio<initial.ratio);
const tablet=governor('auto',true);
tablet.start();
feed(tablet,300,16);
const promoted=tablet.config(1280,800,3);
assert(promoted.ao&&promoted.samples===0&&promoted.ratio**2*1280*800<=1200001);
