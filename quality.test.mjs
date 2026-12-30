import assert from 'node:assert/strict';
import {profiles,readProfile,saveProfile,settings,autoScale} from './js/quality.js';

for(const [name,profile] of Object.entries(profiles)){
  for(const [w,h,dpr] of [[3840,2160,2],[390,844,3],[960,540,1],[1920,1080,1.5]]){
    const {ratio,ao,simpleLens}=settings(name,w,h,dpr,1);
    assert(ratio>0&&ratio<=dpr);
    assert(Math.floor(w*ratio)*Math.floor(h*ratio)<=profile.pixels);
    assert.equal(simpleLens,name==='speed');
    assert.equal(ao,name!=='speed');
  }
}
assert.equal(settings('detail',1920,1080,1,.6).ratio,1);
assert.equal(settings('auto',960,540,1,.7).ao,false);
const adaptive=autoScale();
function windowOf(ms){
  for(let i=0;i<Math.ceil(1800/ms);i++)adaptive.sample(ms);
}
windowOf(30);
assert.equal(adaptive.scale,.9);
windowOf(16);
assert.equal(adaptive.scale,.9);
windowOf(16);
assert.equal(adaptive.scale,.95);
for(let i=0;i<8;i++)windowOf(32);
assert.equal(adaptive.scale,.6);
windowOf(16);
adaptive.reset();
windowOf(16);
assert.equal(adaptive.scale,.6);
for(let i=0;i<20;i++)windowOf(16);
assert.equal(adaptive.scale,1);
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
assert.equal(readProfile(),'auto');
assert(saveProfile('speed'));
assert.equal(readProfile(),'speed');
assert(saveProfile('detail'));
assert.equal(readProfile('?start=quick'),'speed');
assert.equal(readProfile(''),'detail');
storage.set('reservoir.quality.1','constructor');
assert.equal(readProfile(),'auto');
globalThis.localStorage={getItem(){throw Error()},setItem(){throw Error()}};
assert.equal(readProfile(),'auto');
assert(!saveProfile('detail'));
console.log('Graphics presets, pixel caps, adaptive recovery and storage fallback verified');

const {modestDevice,resizeShadow}=await import('./js/quality.js');
assert(modestDevice({},true));
assert(modestDevice({deviceMemory:4,hardwareConcurrency:8},false));
assert(modestDevice({hardwareConcurrency:4},false));
assert(!modestDevice({},false));
assert(!modestDevice({deviceMemory:8,hardwareConcurrency:12},false));
for(const [w,h] of [[390,844],[844,390],[1366,768],[1920,1080]]){
  const phone=settings('auto',w,h,3,1,true);
  assert(phone.lean&&phone.simpleLens&&!phone.ao&&!phone.bloom&&!phone.samples);
  assert(phone.ratio<=1.15&&phone.ratio**2*w*h<=780001);
  assert.deepEqual(settings('detail',w,h,3,.6,true,true),settings('detail',w,h,3,1));
  assert(settings('speed',w,h,1,.6).ratio<settings('speed',w,h,1,1).ratio);
}
assert(settings('auto',1600,900,1,.7).lean);
assert(settings('auto',1600,900,1,.85,false,true).lean);
assert(!settings('auto',1600,900,1,.9,false,true).lean);
const low=autoScale();
for(let i=0;i<60;i++)low.sample(32,true);
assert.equal(low.scale,1);
for(let i=0;i<45;i++)low.sample(40,true);
assert.equal(low.scale,.9);
for(let i=0;i<180;i++)low.sample(20,true);
assert.equal(low.scale,.95);
const T=await import('./vendor/three.js');
const light=new T.DirectionalLight();
let releases=0;
light.shadow.map=new T.WebGLRenderTarget(512,512);
light.shadow.map.addEventListener('dispose',()=>releases++);
resizeShadow(light,512);
assert.equal(releases,0);
resizeShadow(light,1024);
assert.equal(releases,1);
assert.equal(light.shadow.map,null);
assert(light.shadow.needsUpdate);
assert.deepEqual(light.shadow.mapSize.toArray(),[1024,1024]);

const laptop={platform:'Linux x86_64',hardwareConcurrency:8,deviceMemory:8};
assert(modestDevice(laptop,false));
assert(modestDevice({...laptop,deviceMemory:undefined},false));
assert(!modestDevice({...laptop,hardwareConcurrency:12},false));
assert(settings('auto',1920,1080,1,1,modestDevice(laptop,false)).lean);
assert(!settings('detail',1920,1080,1,1,modestDevice(laptop,false)).lean);
