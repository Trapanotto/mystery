import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from './vendor/three.js';
import {drains,runoff,surfaceY} from './js/runoff.js';
import {layout} from './js/layout.js';
import {randomSource} from './js/terrain.js';
import {prepareSplash,splashSamples} from './js/audio.js';
const {houses}=layout(),outlets=drains(houses);
assert.equal(outlets.length,30);
const model=JSON.parse(readFileSync('assets/architecture/altgrund.gltf'));
const binary=readFileSync('assets/architecture/altgrund.bin');
for(const [i,{at,hit,duration}] of outlets.entries()){
  const h=houses[Math.floor(i/2)];
  const node=model.nodes.find(n=>n.name==='Haus'+h.id+'_outside');
  const metal=model.meshes[node.mesh].primitives.find(p=>model.materials[p.material].name==='metal');
  const pos=model.accessors[metal.attributes.POSITION],view=model.bufferViews[pos.bufferView];
  const lip=at(0).sub(new T.Vector3(h.x,h.y,h.z));
  let error=Infinity;
  for(let j=0;j<pos.count;j++){
    const off=(view.byteOffset||0)+(pos.byteOffset||0)+j*(view.byteStride||12);
    const p=new T.Vector3(binary.readFloatLE(off),binary.readFloatLE(off+4),binary.readFloatLE(off+8));
    error=Math.min(error,lip.distanceTo(p));
  }
  assert.ok(error<.001,'Gutter '+i+' offset '+error);
  assert.ok(Math.abs(hit.y-surfaceY(hit.x,hit.z))<.001);
  assert.ok(duration>.1&&duration<.65);
  for(let t=0;t<duration;t+=.01){
    const p=at(t);
    assert.ok(p.y>surfaceY(p.x,p.z)-.001);
  }
}
const scene=new T.Scene(),update=runoff(scene,houses,{});
assert.equal(scene.children.length,2);
const [streams,spray]=scene.children;
const vertices=streams.geometry.attributes.position;
const seeds=streams.geometry.attributes.seed;
for(let i=0;i<vertices.count;i++){
  if(seeds.getX(i)!==-1)continue;
  const y=surfaceY(vertices.getX(i),vertices.getZ(i))+.009;
  assert(Math.abs(vertices.getY(i)-y)<.00001);
}
update(outlets[4].hit,true,'speed');
update({x:0,z:24},true,'auto');
assert(!spray.visible&&!spray.geometry.index&&!spray.geometry.attributes.position);
assert.ok(update(outlets[4].hit,true,'detail'));
const foamBuffer=spray.geometry.attributes.position;
assert.equal(foamBuffer.count,72*outlets.length);
assert.ok(streams.visible&&spray.visible);
update(outlets[4].hit,true,'speed');assert.ok(streams.visible&&!spray.visible);
update(outlets[4].hit,false,'detail');assert.ok(!streams.visible&&!spray.visible);
assert.equal(update({x:0,z:24},true,'auto'),null);
assert.ok(!streams.visible&&!spray.visible);
const samples=new Float32Array(72000);
splashSamples(samples,24000,randomSource());
const batched=new Float32Array(samples.length);
const done=prepareSplash(batched,24000,randomSource());
assert.ok(batched.every(v=>v===0),'defer synthesis beyond the current frame');
await done;
assert.deepEqual(batched,samples);
assert.ok(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
const rms=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length);
assert.ok(rms>.01&&rms<.2);

// Repeated selection, long jumps and a profile change must not scramble
// outlet ranges or trigger uploads when the same outlets stay visible.
for(const {hit} of [...outlets,...outlets.slice().reverse()]){
  update(hit,true,'speed');
  assert(!spray.visible);
  update(hit,true,'auto');
  assert.equal(spray.geometry.attributes.position,foamBuffer);
  for(const [mesh,radius] of [[streams,20],[spray,13]]){
    const {index,drawRange}=mesh.geometry;
    const stride=index.count/outlets.length;
    let count=0;
    for(const [i,o] of outlets.entries()){
      if(Math.hypot(o.hit.x-hit.x,o.hit.z-hit.z)>=radius)continue;
      const vertices=mesh.geometry.attributes.position.count/outlets.length;
      for(let k=0;k<stride;k++)assert.equal(Math.floor(index.getX(count++)/vertices),i);
    }
    assert.equal(drawRange.count,count);
    assert(count<index.count);
    const version=index.version;
    update(hit,true,'detail');
    assert.equal(index.version,version);
  }
}
