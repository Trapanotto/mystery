import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {streamQueue} from './js/streamQueue.js';
import {includeAddress,villageQueue} from './js/villageParts.js';
import {layout} from './js/layout.js';
import {detailAllowed} from './js/startTextures.js';
import {startTiles} from './js/startTiles.js';

const turns=[],start=[],releases=[];
const enqueue=streamQueue(fn=>turns.push(fn));
async function tick(){
  assert.equal(turns.length,1);
  turns.shift()();
  await new Promise(resolve=>setImmediate(resolve));
}
let score=4;
const model=(name,priority)=>enqueue('model',()=>new Promise(resolve=>{
  start.push(name);releases.push(resolve);
}),priority);
const a=model('far',()=>score),b=model('near',()=>1),c=model('middle',()=>2);
await tick();
assert.deepEqual(start,['near']);
score=0;
await tick();
assert.deepEqual(start,['near','far']);
// Both slots occupied. No busy loop while waiting for I/O.
assert.equal(turns.length,0);
const image=enqueue('image',()=>start.push('image'));
const step=enqueue(null,()=>start.push('upload'));
await tick();
assert.equal(start.at(-1),'upload');
await tick();
assert.equal(start.at(-1),'image');
releases[0]();
await new Promise(resolve=>setImmediate(resolve));
await tick();
assert.equal(start.at(-1),'middle');
releases[1]();releases[2]();
await Promise.all([a,b,c,image,step]);
const failure=assert.rejects(enqueue('model',()=>{throw Error('offline')}),/offline/);
await tick();await failure;
const nested=enqueue('model',()=>enqueue('image',()=>enqueue(null,()=>42)));
await tick();await tick();await tick();
assert.equal(await nested,42);

const player={x:0,z:27};
const queue=villageQueue(layout().houses,player);
const closest=()=>queue.slice().sort((a,b)=>a.priority()-b.priority())[0].name;
assert.equal(closest(),'street0');
player.x=-7;player.z=-75;
assert.equal(closest(),'church');

function read(name){
  const raw=gunzipSync(readFileSync('assets/mobile/'+name+'.pack'));
  const end=20+raw.readUInt32LE(12);
  const g=JSON.parse(raw.subarray(20,end));
  function data(i){
    const a=g.accessors[i],v=g.bufferViews[a.bufferView];
    const offset=end+8+v.byteOffset;
    return raw.subarray(offset,offset+v.byteLength);
  }
  return {g,data};
}
const original=read('village'),names=new Set(),meshes=new Set();
for(const {name} of queue){
  const {g,data}=read(name);
  assert(statSync('assets/mobile/'+name+'.pack').size<500000);
  for(const i of g.scenes[0].nodes){
    const root=g.nodes[i];
    assert(includeAddress(name,root.name)&&!names.has(root.name));names.add(root.name);
    if(root.name!=='Kirche')assert.deepEqual(g.nodes[i].children.map(j=>g.nodes[j].extras.part).sort(),['far','inside','outside','ridge','roof']);
  }
  for(const mesh of g.meshes){
    assert(!meshes.has(mesh.name));meshes.add(mesh.name);
    const ref=original.g.meshes.find(m=>m.name===mesh.name);
    assert.equal(mesh.primitives.length,ref.primitives.length);
    for(const [i,p] of mesh.primitives.entries()){
      const old=ref.primitives[i];
      assert.equal(p.material,old.material);
      assert.deepEqual(data(p.indices),original.data(old.indices));
      for(const k of Object.keys(old.attributes))assert.deepEqual(data(p.attributes[k]),original.data(old.attributes[k]));
    }
  }
}
assert.equal(names.size,16);
assert.equal(meshes.size,original.g.meshes.length);
assert(detailAllowed({deviceMemory:4}));
assert(!detailAllowed({deviceMemory:2}));
assert(!detailAllowed({connection:{saveData:true}}));
assert(!detailAllowed({connection:{effectiveType:'2g'}}));
let bytes=0;
for(const file of startTiles.filter(n=>n.endsWith('_diff_1k.jpg'))){
  const image=readFileSync('assets/mobile/detail-'+file);
  bytes+=image.length;
  const start=image.indexOf(Buffer.from([255,194]));
  assert(start>0&&image.readUInt16BE(start+7)>=768);
}
assert(bytes<1200000);
console.log('Streaming lanes, dynamic priorities, all village primitives and detail textures verified',bytes);
